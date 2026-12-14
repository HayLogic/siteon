alter table public.workspaces add column is_internal boolean not null default false;
create unique index one_internal_workspace on public.workspaces (is_internal) where is_internal;

insert into public.workspaces (id,name,status,is_internal)
values ('10000000-0000-4000-8000-000000000003','siteon.am · Վաճառք','active',true);
insert into public.pipeline_stages (workspace_id,name,"order",is_won,is_lost) values
  ('10000000-0000-4000-8000-000000000003','Նոր',1,false,false),
  ('10000000-0000-4000-8000-000000000003','Կապ հաստատված',2,false,false),
  ('10000000-0000-4000-8000-000000000003','Պայմանագիրը կնքված է',3,false,false),
  ('10000000-0000-4000-8000-000000000003','Վճարված',4,true,false),
  ('10000000-0000-4000-8000-000000000003','Կորցրած',5,false,true);

-- The team's sales leads stay private even if an internal membership is added by mistake.
create or replace function private.is_member(workspace uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members member
    join public.workspaces w on w.id = member.workspace_id and not w.is_internal
    where member.workspace_id = workspace and member.user_id = (select auth.uid())
  )
$$;
drop policy membership_read on public.workspace_members;
create policy membership_read on public.workspace_members for select to authenticated
using ((select private.is_team()) or (user_id = (select auth.uid()) and private.is_member(workspace_id)));

alter table public.leads add column intake jsonb not null default '{}',
  add column intake_fingerprint text;
create index sales_intake_phone_idx on public.leads (workspace_id,phone,created_at) where source = 'form';
create index sales_intake_request_idx on public.leads (workspace_id,intake_fingerprint,created_at)
  where source = 'form' and intake_fingerprint is not null;

create function private.sales_workspace() returns uuid
language sql stable security definer set search_path = ''
as $$ select id from public.workspaces where is_internal $$;

create function private.register_sales_lead(
  lead_name text, lead_phone text, lead_email text, tracking jsonb, details jsonb, origin text, fingerprint text
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare workspace uuid := private.sales_workspace(); lead uuid; stage uuid; normalized_phone text;
begin
  normalized_phone := regexp_replace(coalesce(lead_phone,''),'[^+0-9]','','g');
  if lead_name is null or length(btrim(lead_name)) not between 1 and 120
    or normalized_phone !~ '^\+?[0-9]{7,15}$'
    or length(coalesce(lead_email,'')) > 254
    or jsonb_typeof(tracking) is distinct from 'object' or pg_column_size(tracking) > 4096
    or jsonb_typeof(details) is distinct from 'object' or pg_column_size(details) > 4096 then
    raise exception 'Invalid lead' using errcode = '22023';
  end if;
  if origin = 'form' then
    perform pg_advisory_xact_lock(hashtextextended('siteon:start:phone:' || normalized_phone,0));
    if (select count(*) from public.leads where workspace_id = workspace and source = 'form'
        and phone = normalized_phone and created_at > now() - interval '1 hour') >= 3 then
      raise exception 'Rate limit' using errcode = 'PT429';
    end if;
    if fingerprint is not null then
      perform pg_advisory_xact_lock(hashtextextended('siteon:start:request:' || fingerprint,0));
      if (select count(*) from public.leads where workspace_id = workspace and source = 'form'
          and intake_fingerprint = fingerprint and created_at > now() - interval '1 hour') >= 30 then
        raise exception 'Rate limit' using errcode = 'PT429';
      end if;
    end if;
  end if;
  select id into strict stage from public.pipeline_stages where workspace_id = workspace and "order" = 1;
  insert into public.leads (workspace_id,name,phone,email,source,page,utm,stage_id,intake,intake_fingerprint)
  values (workspace,btrim(lead_name),normalized_phone,nullif(btrim(lead_email),''),origin,
    case when origin = 'form' then '/start' end,tracking,stage,details,fingerprint)
  returning id into lead;
  return lead;
end;
$$;

create function public.submit_start_lead(lead_name text, lead_phone text, lead_email text,
  tracking jsonb, details jsonb, fingerprint text)
returns uuid language sql security definer set search_path = ''
as $$ select private.register_sales_lead(lead_name,lead_phone,lead_email,tracking,details,'form',fingerprint) $$;

create function public.add_sales_lead(lead_name text, lead_phone text, lead_email text)
returns uuid language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  return private.register_sales_lead(lead_name,lead_phone,lead_email,'{}','{}','manual',null);
end;
$$;

create function public.move_sales_lead(lead uuid, destination uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare workspace uuid := private.sales_workspace();
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  if destination is null or not exists (
    select 1 from public.pipeline_stages where id = destination and workspace_id = workspace
  ) then raise exception 'Invalid stage' using errcode = '22023'; end if;
  update public.leads set stage_id = destination where id = lead and workspace_id = workspace;
  if not found then raise no_data_found; end if;
end;
$$;

create function public.add_build_task(client uuid, summary text, manager uuid, due timestamptz)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare item uuid;
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  if summary is null or length(btrim(summary)) not between 1 and 500 or due is null or not exists (
    select 1 from public.workspaces where id = client and not is_internal
  ) or (manager is not null and not exists (
    select 1 from public.users where id = manager and role in ('manager','superadmin')
  )) then raise exception 'Invalid build task' using errcode = '22023'; end if;
  insert into public.tasks (workspace_id,text,kind,manager_id,due_at,author_id)
  values (client,btrim(summary),'build_site',manager,due,auth.uid()) returning id into item;
  return item;
end;
$$;

create function public.update_work_item(item uuid, item_type text, new_status text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  if item_type = 'build' and new_status in ('open','done') then
    update public.tasks set done = (new_status = 'done') where id = item and kind = 'build_site';
  elsif item_type = 'request' and new_status in ('new','in_progress','done','closed') then
    update public.change_requests set status = new_status where id = item;
  else raise exception 'Invalid work item' using errcode = '22023';
  end if;
  if not found then raise no_data_found; end if;
end;
$$;

revoke execute on function private.sales_workspace(),
  private.register_sales_lead(text,text,text,jsonb,jsonb,text,text) from public, anon, authenticated;
revoke execute on function public.submit_start_lead(text,text,text,jsonb,jsonb,text)
  from public, anon, authenticated;
grant execute on function public.submit_start_lead(text,text,text,jsonb,jsonb,text) to service_role;
revoke execute on function public.add_sales_lead(text,text,text), public.move_sales_lead(uuid,uuid),
  public.add_build_task(uuid,text,uuid,timestamptz), public.update_work_item(uuid,text,text) from public, anon;
grant execute on function public.add_sales_lead(text,text,text), public.move_sales_lead(uuid,uuid),
  public.add_build_task(uuid,text,uuid,timestamptz), public.update_work_item(uuid,text,text) to authenticated;
