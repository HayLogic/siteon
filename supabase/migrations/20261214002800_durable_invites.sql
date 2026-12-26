alter table public.cabinet_staff_invites add column accepted_at timestamptz,
  alter column expires_at set default now()+interval '7 days';

create or replace function public.cabinet_accept_staff_invite(invite uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare w uuid; pending public.cabinet_staff_invites%rowtype; recipient uuid:=auth.uid(); address text; limit_count integer;
begin
  select lower(email) into address from auth.users where id=recipient and email_confirmed_at is not null;
  if address is null then raise insufficient_privilege; end if;
  select workspace_id into w from public.cabinet_staff_invites where id=invite and email=address and expires_at>now() and accepted_at is null;
  if w is null then raise insufficient_privilege; end if;
  perform 1 from public.workspaces where id=w and not is_internal for update;
  if not found then raise insufficient_privilege; end if;
  select * into pending from public.cabinet_staff_invites where id=invite and email=address and expires_at>now() and accepted_at is null for update;
  if not found then raise insufficient_privilege; end if;
  if exists(select 1 from public.workspace_members where workspace_id=w and user_id=recipient) then
    update public.cabinet_staff_invites set accepted_at=now() where id=invite;
    return w;
  end if;
  limit_count:=coalesce(((private.cabinet_crm_plan(w)).limits->>'crm_users')::int,0);
  if pending.membership_role='staff' and (select count(*) from public.workspace_members where workspace_id=w)>=limit_count
    then raise exception 'Staff limit' using errcode='PT429'; end if;
  insert into public.users(id,name,email,role) values(recipient,split_part(address,'@',1),address,pending.membership_role) on conflict(id) do nothing;
  if not exists(select 1 from public.users u where u.id=recipient and u.role in ('owner','staff')) then raise insufficient_privilege; end if;
  if pending.membership_role='owner' then
    update public.users set role='owner' where id=recipient and role='staff';
  end if;
  insert into public.workspace_members(workspace_id,user_id,role) values(w,recipient,pending.membership_role);
  update public.cabinet_staff_invites set accepted_at=now() where id=invite;
  return w;
end
$$;

create or replace function public.cabinet_invite_staff(workspace uuid,email text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare address text:=lower(btrim(email)); recipient uuid; pending uuid; allowed integer; used integer;
begin
  if private.cabinet_role(workspace) is distinct from 'owner' then raise insufficient_privilege; end if;
  if length(coalesce(address,'')) not between 3 and 254 or address !~ '^[^ @]+@[^ @]+\.[^ @]+$'
    then raise invalid_parameter_value; end if;
  perform 1 from public.workspaces where id=workspace for update;
  select i.id into pending from public.cabinet_staff_invites i where i.workspace_id=workspace and i.email=address and i.expires_at>now() and i.accepted_at is null;
  select u.id into recipient from auth.users u where lower(u.email)=address;
  if exists(select 1 from public.workspace_members m where m.workspace_id=workspace and m.user_id=recipient) then
    return jsonb_build_object('member',true);
  end if;
  if exists(select 1 from public.users u where u.id=recipient and u.role not in ('owner','staff')) then raise insufficient_privilege; end if;
  allowed:=coalesce(((private.cabinet_crm_plan(workspace)).limits->>'crm_users')::int,0);
  select (select count(*) from public.workspace_members m where m.workspace_id=workspace)+
    (select count(*) from public.cabinet_staff_invites i where i.workspace_id=workspace and i.expires_at>now() and i.accepted_at is null) into used;
  if pending is null then
    if used>=allowed then raise exception 'Staff limit' using errcode='PT429'; end if;
    insert into public.cabinet_staff_invites(workspace_id,email) values(workspace,address)
      on conflict on constraint cabinet_staff_invites_workspace_id_email_key do update
        set id=gen_random_uuid(),expires_at=now()+interval '7 days',accepted_at=null
        where cabinet_staff_invites.membership_role='staff'
      returning id into pending;
    if pending is null then raise invalid_parameter_value; end if;
  end if;
  return jsonb_build_object('invite',pending,'existing',recipient is not null);
end
$$;

create function public.team_invitations(client uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  return (
    select coalesce(jsonb_agg(item order by item->>'email'),'[]'::jsonb) from (
      select jsonb_build_object('id',i.id,'email',i.email,'role',i.membership_role,'expires',i.expires_at,
        'status',case when i.accepted_at is not null then 'accepted' when i.expires_at<=now() then 'expired' else 'sent' end) item
      from public.cabinet_staff_invites i where i.workspace_id=client
      union all
      select jsonb_build_object('email',a.email,'role',m.role,'status','accepted') from public.workspace_members m
        join auth.users a on a.id=m.user_id
        where m.workspace_id=client and a.email is not null and not exists(
          select 1 from public.cabinet_staff_invites i where i.workspace_id=client and i.email=lower(a.email))
    ) items
  );
end
$$;

create function public.team_invitation_link(client uuid, invite uuid, resend boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare link_id uuid;
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  perform 1 from public.workspaces where id=client and not is_internal for update;
  if not found then raise insufficient_privilege; end if;
  if resend then
    update public.cabinet_staff_invites set id=gen_random_uuid(),expires_at=now()+interval '7 days'
    where id=invite and workspace_id=client and accepted_at is null returning id into link_id;
    if link_id is not null then insert into private.notification_jobs(kind,entity_id) values('owner_invite',link_id); end if;
  else
    select id into link_id from public.cabinet_staff_invites where id=invite and workspace_id=client
      and accepted_at is null and expires_at>now();
  end if;
  if link_id is null then raise invalid_parameter_value; end if;
  insert into public.audit_log(workspace_id,actor_id,action,entity,entity_id)
    values(client,auth.uid(),case when resend then 'resend_invite' else 'copy_invite' end,'cabinet_staff_invites',link_id::text);
  return link_id;
end
$$;

create function public.cabinet_invite_target(invite uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('email',i.email,
    'existing',exists(select 1 from auth.users a where lower(a.email)=i.email))
  from public.cabinet_staff_invites i where i.id=invite and i.accepted_at is null and i.expires_at>now()
$$;
revoke execute on function public.team_invitations(uuid),public.team_invitation_link(uuid,uuid,boolean),
 public.cabinet_invite_target(uuid) from public,anon,authenticated;
grant execute on function public.team_invitations(uuid),public.team_invitation_link(uuid,uuid,boolean) to authenticated;
grant execute on function public.cabinet_invite_target(uuid) to service_role;
