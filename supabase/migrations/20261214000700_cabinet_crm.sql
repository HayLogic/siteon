update public.plans set limits=limits||'{"crm_reminders":true,"crm_tags":true,"crm_contacts":true,"crm_source_stats":true}'::jsonb
where code in ('business','pro');

create function private.cabinet_crm_plan(workspace uuid)
returns public.plans language sql stable security definer set search_path=''
as $$
  select p from public.subscriptions s join public.plans p on p.id=s.plan_id
  where s.workspace_id=workspace and s.status in ('active','unpaid','suspended') and p.limits->'crm'='true'::jsonb
  order by p.price_amd desc,s.created_at desc limit 1
$$;

create function private.cabinet_has(workspace uuid, flag text)
returns boolean language sql stable security definer set search_path=''
as $$ select coalesce((private.cabinet_crm_plan(workspace)).limits->flag='true'::jsonb,false) $$;

create function public.cabinet_crm_flags(workspace uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
begin
  if private.cabinet_role(workspace) is null then raise insufficient_privilege; end if;
  return coalesce((private.cabinet_crm_plan(workspace)).limits,'{}'::jsonb);
end
$$;

insert into public.pipeline_stages(workspace_id,name,"order",is_won,is_lost)
select w.id,s.name,s.position,s.position=3,s.position=4 from public.workspaces w
cross join (values ('Նոր',1),('Կապ հաստատված',2),('Գրանցված',3),('Փակված',4)) s(name,position)
where not w.is_internal and not exists(select 1 from public.pipeline_stages p where p.workspace_id=w.id);
create function private.seed_cabinet_stages()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  if not new.is_internal then
    insert into public.pipeline_stages(workspace_id,name,"order",is_won,is_lost) values
      (new.id,'Նոր',1,false,false),(new.id,'Կապ հաստատված',2,false,false),
      (new.id,'Գրանցված',3,true,false),(new.id,'Փակված',4,false,true);
  end if;
  return null;
end
$$;
create trigger seed_pipeline after insert on public.workspaces for each row execute function private.seed_cabinet_stages();

alter table public.leads drop constraint leads_source_check;
alter table public.leads add constraint leads_source_check check(source in (
 'form','call_click','whatsapp_click','manual','call','instagram_dm','walk_in'
));
alter table public.leads add column tags text[] not null default '{}';

drop policy workspace_read on public.contacts;
create policy workspace_read on public.contacts for select to authenticated
using ((select private.is_team()) or (private.is_member(workspace_id) and private.cabinet_has(workspace_id,'crm_contacts')));
drop policy workspace_read on public.tasks;
create policy workspace_read on public.tasks for select to authenticated
using ((select private.is_team()) or (kind='reminder' and private.is_member(workspace_id) and private.cabinet_has(workspace_id,'crm_reminders')));

create function public.cabinet_lead_action(workspace uuid, lead uuid, operation text, payload jsonb)
returns void language plpgsql security definer set search_path=''
as $$
declare stage uuid; phone text; label text;
begin
  if private.cabinet_role(workspace) is null or not private.cabinet_has(workspace,'crm') then raise insufficient_privilege; end if;
  if operation='add' then
    label:=btrim(payload->>'name');
    phone:=regexp_replace(coalesce(payload->>'phone',''),'[^+0-9]','','g');
    if length(coalesce(label,'')) not between 1 and 120 or phone !~ '^\+?[0-9]{7,15}$'
      or length(coalesce(payload->>'email',''))>254
      or coalesce(payload->>'source','') not in ('call','instagram_dm','walk_in') then raise invalid_parameter_value; end if;
    select id into stage from public.pipeline_stages where workspace_id=workspace order by "order" limit 1;
    insert into public.leads(workspace_id,name,phone,email,source,stage_id)
    values(workspace,label,phone,nullif(btrim(payload->>'email'),''),payload->>'source',stage);
    return;
  end if;
  perform 1 from public.leads where id=lead and workspace_id=workspace for update;
  if not found then raise insufficient_privilege; end if;
  label:=btrim(payload->>'text');
  case operation
    when 'move' then
      stage:=(payload->>'stage')::uuid;
      if not exists(select 1 from public.pipeline_stages where id=stage and workspace_id=workspace) then raise invalid_parameter_value; end if;
      update public.leads set stage_id=stage where id=lead;
    when 'note' then
      if length(coalesce(label,'')) not between 1 and 2000 then raise invalid_parameter_value; end if;
      insert into public.notes(workspace_id,lead_id,text,author_id) values(workspace,lead,label,auth.uid());
    when 'reminder' then
      if not private.cabinet_has(workspace,'crm_reminders') then raise insufficient_privilege; end if;
      if length(coalesce(label,'')) not between 1 and 500 or payload->>'due' is null then raise invalid_parameter_value; end if;
      insert into public.tasks(workspace_id,lead_id,text,due_at,kind,author_id)
        values(workspace,lead,label,(payload->>'due')::timestamptz,'reminder',auth.uid());
    when 'complete' then
      if not private.cabinet_has(workspace,'crm_reminders') then raise insufficient_privilege; end if;
      update public.tasks set done=true where id=(payload->>'task')::uuid and lead_id=lead and workspace_id=workspace and kind='reminder';
    when 'tags' then
      if not private.cabinet_has(workspace,'crm_tags') then raise insufficient_privilege; end if;
      if length(coalesce(label,''))>500 then raise invalid_parameter_value; end if;
      update public.leads set tags=array(select distinct btrim(tag) from unnest(string_to_array(label,',')) tag
        where btrim(tag)<>'' order by btrim(tag) limit 20) where id=lead;
    else raise invalid_parameter_value;
  end case;
end
$$;

create function public.cabinet_lead_history(workspace uuid, lead uuid)
returns table(at timestamptz,action text,stage_id text)
language plpgsql stable security definer set search_path=''
as $$
begin
  if private.cabinet_role(workspace) is null or not private.cabinet_has(workspace,'crm')
    or not exists(select 1 from public.leads where id=lead and workspace_id=workspace)
    then raise insufficient_privilege; end if;
  return query select a.at,a.action,a.after->>'stage_id'
    from public.audit_log a where a.workspace_id=workspace and a.entity='leads' and a.entity_id=lead::text
    order by a.at desc,a.id desc limit 50;
end
$$;

create function public.cabinet_merge_contacts(workspace uuid, phone text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare normalized text:=regexp_replace(coalesce(phone,''),'[^+0-9]','','g');
  target uuid; duplicates uuid[]; details public.leads%rowtype;
begin
  if private.cabinet_role(workspace) is null or not private.cabinet_has(workspace,'crm_contacts') then raise insufficient_privilege; end if;
  if normalized !~ '^\+?[0-9]{7,15}$' then raise invalid_parameter_value; end if;
  perform 1 from public.workspaces where id=workspace for update;
  select array_agg(c.id order by (c.phone=normalized) desc,c.first_seen) into duplicates
    from public.contacts c where c.workspace_id=workspace and regexp_replace(c.phone,'[^+0-9]','','g')=normalized;
  target:=duplicates[1];
  if target is null then
    select l.* into strict details from public.leads l where l.workspace_id=workspace
      and regexp_replace(l.phone,'[^+0-9]','','g')=normalized order by l.created_at desc limit 1;
    insert into public.contacts(workspace_id,name,phone,email) values(workspace,details.name,normalized,details.email) returning id into target;
  else
    update public.contacts c set phone=normalized,
      tags=array(select distinct tag from public.contacts other cross join lateral unnest(other.tags) tag where other.id=any(duplicates)),
      last_seen=(select max(other.last_seen) from public.contacts other where other.id=any(duplicates))
    where c.id=target;
  end if;
  update public.leads l set contact_id=target where l.workspace_id=workspace and (
    regexp_replace(l.phone,'[^+0-9]','','g')=normalized or l.contact_id=any(duplicates));
  delete from public.contacts c where c.id=any(duplicates) and c.id<>target;
  return target;
end
$$;

create function public.cabinet_crm_sources(workspace uuid)
returns table(source text,total bigint)
language plpgsql stable security definer set search_path=''
as $$
begin
  if private.cabinet_role(workspace) is null or not private.cabinet_has(workspace,'crm_source_stats')
    then raise insufficient_privilege; end if;
  return query select l.source,count(*) from public.leads l where l.workspace_id=workspace group by l.source order by count(*) desc;
end
$$;

create table public.cabinet_staff_invites (
  id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces on delete cascade,
  email text not null, expires_at timestamptz not null default now()+interval '1 day',
  unique(workspace_id,email)
);
alter table public.cabinet_staff_invites enable row level security;
revoke all on public.cabinet_staff_invites from anon,authenticated;
create trigger audit_changes after insert or update or delete on public.cabinet_staff_invites for each row execute function private.record_change();

create function public.cabinet_invite_staff(workspace uuid, email text)
returns boolean language plpgsql security definer set search_path=''
as $$
declare address text:=lower(btrim(email)); member uuid; allowed integer; reserved boolean; used integer;
begin
  if private.cabinet_role(workspace) is distinct from 'owner' then raise insufficient_privilege; end if;
  if length(coalesce(address,'')) not between 3 and 254 or address !~ '^[^ @]+@[^ @]+\.[^ @]+$'
    then raise invalid_parameter_value; end if;
  perform 1 from public.workspaces where id=workspace for update;
  delete from public.cabinet_staff_invites i where i.workspace_id=workspace and i.expires_at<=now();
  select exists(select 1 from public.cabinet_staff_invites i where i.workspace_id=workspace and i.email=address) into reserved;
  select u.id into member from auth.users u where lower(u.email)=address;
  if exists(select 1 from public.workspace_members m where m.workspace_id=workspace and m.user_id=member) then return true; end if;
  allowed:=coalesce(((private.cabinet_crm_plan(workspace)).limits->>'crm_users')::int,0);
  select (select count(*) from public.workspace_members m where m.workspace_id=workspace)+
    (select count(*) from public.cabinet_staff_invites i where i.workspace_id=workspace) into used;
  if not reserved and used>=allowed then raise exception 'Staff limit' using errcode='PT429'; end if;
  if member is null then
    insert into public.cabinet_staff_invites(workspace_id,email) values(workspace,address)
      on conflict on constraint cabinet_staff_invites_workspace_id_email_key do nothing;
    return false;
  end if;
  insert into public.users(id,name,email,role) values(member,split_part(address,'@',1),address,'staff') on conflict(id) do nothing;
  if not exists(select 1 from public.users u where u.id=member and u.role in ('owner','staff')) then raise insufficient_privilege; end if;
  insert into public.workspace_members(workspace_id,user_id,role) values(workspace,member,'staff');
  delete from public.cabinet_staff_invites i where i.workspace_id=workspace and i.email=address;
  return true;
end
$$;
revoke execute on function private.cabinet_crm_plan(uuid),private.cabinet_has(uuid,text),private.seed_cabinet_stages() from public,anon,authenticated;
grant execute on function private.cabinet_has(uuid,text) to authenticated;
revoke execute on function public.cabinet_crm_flags(uuid),public.cabinet_lead_action(uuid,uuid,text,jsonb),
  public.cabinet_lead_history(uuid,uuid),public.cabinet_merge_contacts(uuid,text),
  public.cabinet_crm_sources(uuid),public.cabinet_invite_staff(uuid,text) from public,anon;
grant execute on function public.cabinet_crm_flags(uuid),public.cabinet_lead_action(uuid,uuid,text,jsonb),
  public.cabinet_lead_history(uuid,uuid),public.cabinet_merge_contacts(uuid,text),
  public.cabinet_crm_sources(uuid),public.cabinet_invite_staff(uuid,text) to authenticated;
