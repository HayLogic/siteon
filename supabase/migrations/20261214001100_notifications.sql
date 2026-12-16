create table private.notification_jobs (
  id uuid primary key default gen_random_uuid(), kind text not null, entity_id uuid not null,
  due_at timestamptz not null default now(), lease_until timestamptz, lease_id uuid,
  attempts integer not null default 0, finished_at timestamptz, unique(kind,entity_id)
);
create index notification_due on private.notification_jobs(due_at) where finished_at is null;
create table private.telegram_destinations (
  workspace_id uuid primary key references public.workspaces on delete cascade, chat_id text,
  connect_token uuid unique, expires_at timestamptz
);
alter table private.notification_jobs enable row level security;
alter table private.telegram_destinations enable row level security;

create function private.notify_new_lead() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.source='form' and new.page='/start' and exists(select 1 from public.workspaces w where w.id=new.workspace_id and w.is_internal) then
    insert into private.notification_jobs(kind,entity_id) values('registration',new.id);
  elsif new.source='form' and new.intake?'site_id' then
    insert into private.notification_jobs(kind,entity_id,due_at) values
      ('lead',new.id,now()),('lead_reminder',new.id,now()+interval '1 hour');
  end if;
  return null;
end
$$;
create trigger queue_lead_notifications after insert on public.leads for each row execute function private.notify_new_lead();

create function public.telegram_connect(workspace uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare token uuid:=gen_random_uuid();
begin
  if private.cabinet_role(workspace) is distinct from 'owner' then raise insufficient_privilege; end if;
  insert into private.telegram_destinations(workspace_id,connect_token,expires_at)
    values(workspace,token,now()+interval '15 minutes')
    on conflict on constraint telegram_destinations_pkey do update
    set connect_token=excluded.connect_token,expires_at=excluded.expires_at;
  return token;
end
$$;
create function public.telegram_confirm(token uuid, chat text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
  if chat !~ '^[0-9]{1,20}$' then return false; end if;
  update private.telegram_destinations set chat_id=chat,connect_token=null,expires_at=null
  where connect_token=token and expires_at>now();
  return found;
end
$$;

create function public.claim_notifications() returns setof jsonb
language sql security definer set search_path='' as $$
  with batch as (
    select id from private.notification_jobs where due_at<=now() and finished_at is null
      and (lease_until is null or lease_until<now()) order by due_at limit 15 for update skip locked
  ), claimed as (
    update private.notification_jobs j set lease_until=now()+interval '5 minutes',lease_id=gen_random_uuid(),attempts=attempts+1
    from batch where j.id=batch.id returning j.*
  )
  select to_jsonb(j) from claimed j
$$;

create function private.notification_details(kind text,entity uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('name',l.name,'phone',l.phone,'chat',d.chat_id,'email',owner.email,'skip',
    kind='lead_reminder' and (
      exists(select 1 from public.notes n where n.lead_id=l.id)
      or exists(select 1 from public.audit_log a where a.workspace_id=l.workspace_id and a.entity='leads'
        and a.entity_id=l.id::text and a.before->'stage_id' is distinct from a.after->'stage_id' and a.action='update')
    ))
  from public.leads l left join private.telegram_destinations d on d.workspace_id=l.workspace_id
  left join lateral (
    select u.email from public.workspace_members m join auth.users u on u.id=m.user_id
    where m.workspace_id=l.workspace_id and m.role='owner' and u.email_confirmed_at is not null
    order by m.user_id limit 1
  ) owner on true
  where l.id=entity
$$;
create function public.notification_details(kind text,entity uuid) returns jsonb
language sql stable security definer set search_path='' as $$ select private.notification_details(kind,entity) $$;

create function public.finish_notification(job uuid,lease uuid,delivered boolean) returns void
language sql security definer set search_path='' as $$
  update private.notification_jobs set lease_until=null,lease_id=null,
    finished_at=case when delivered or attempts>=8 then now() end,
    due_at=case when delivered then due_at else now()+make_interval(mins=>least(attempts*attempts,60)) end
  where id=job and lease_id=lease
$$;

create table private.password_reset_limits(email_hash text primary key, available_at timestamptz not null);
alter table private.password_reset_limits enable row level security;
create function public.allow_cabinet_reset(email_hash text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
  delete from private.password_reset_limits where available_at<now()-interval '1 day';
  insert into private.password_reset_limits values(email_hash,now()+interval '5 minutes')
  on conflict on constraint password_reset_limits_pkey do update set available_at=excluded.available_at
  where password_reset_limits.available_at<=now();
  return found;
end
$$;

revoke execute on function private.notify_new_lead(),private.notification_details(text,uuid),
  public.telegram_connect(uuid),public.telegram_confirm(uuid,text),public.claim_notifications(),
  public.notification_details(text,uuid),public.finish_notification(uuid,uuid,boolean),public.allow_cabinet_reset(text)
from public,anon,authenticated;
grant execute on function public.telegram_connect(uuid) to authenticated;
grant execute on function public.telegram_confirm(uuid,text),public.claim_notifications(),
  public.notification_details(text,uuid),public.finish_notification(uuid,uuid,boolean),public.allow_cabinet_reset(text) to service_role;
