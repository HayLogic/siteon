create table private.support_sessions (
  id uuid primary key default gen_random_uuid(),
  auth_session_id uuid not null,
  actor_id uuid not null references public.users on delete cascade,
  workspace_id uuid not null references public.workspaces on delete cascade,
  target_id uuid not null references public.users on delete cascade,
  started_at timestamptz not null default now(),
  expires_at timestamptz not null default now()+interval '30 minutes',
  ended_at timestamptz
);
alter table private.support_sessions enable row level security;
create unique index active_support_per_login on private.support_sessions (auth_session_id) where ended_at is null;

create function private.active_support_session() returns private.support_sessions
language sql stable security definer set search_path=''
as $$
  select s from private.support_sessions s
  where s.actor_id=(select auth.uid()) and s.auth_session_id::text=(select auth.jwt()->>'session_id')
    and (select auth.jwt()->>'aal')='aal2' and s.ended_at is null and s.expires_at>now()
    and (select private.team_role())='superadmin'
    and exists (select 1 from public.workspace_members m where m.workspace_id=s.workspace_id and m.user_id=s.target_id)
$$;

create or replace function private.is_team() returns boolean
language sql stable security definer set search_path=''
as $$
  select coalesce(private.team_role() in ('superadmin','manager')
    and (select auth.jwt()->>'aal')='aal2'
    and (select (private.active_support_session()).id) is null,false)
$$;

create or replace function private.is_member(workspace uuid) returns boolean
language sql stable security definer set search_path=''
as $$
  with context as (select private.active_support_session() as support)
  select exists (
    select 1 from public.workspace_members m
    join public.workspaces w on w.id=m.workspace_id and not w.is_internal cross join context ctx
    where m.workspace_id=workspace
      and m.user_id=coalesce((ctx.support).target_id,(select auth.uid()))
      and ((ctx.support).id is null or (ctx.support).workspace_id=workspace)
  )
$$;

create function public.current_support_session() returns jsonb
language sql stable security definer set search_path=''
as $$
  select jsonb_build_object('workspace_id',s.workspace_id,'target_name',u.name,'expires_at',s.expires_at)
  from (select (private.active_support_session()).*) s join public.users u on u.id=s.target_id
$$;

create function public.start_support_session(client uuid, member uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare login_id uuid; started private.support_sessions%rowtype;
begin
  if not private.is_team() or private.team_role()<>'superadmin' then raise insufficient_privilege; end if;
  login_id:=(auth.jwt()->>'session_id')::uuid;
  if login_id is null then raise insufficient_privilege; end if;
  if not exists (
    select 1 from public.workspace_members m join public.workspaces w on w.id=m.workspace_id
    join public.users u on u.id=m.user_id
    where m.workspace_id=client and m.user_id=member and not w.is_internal and u.role in ('owner','staff')
  ) then raise exception 'Client account not found' using errcode='22023'; end if;

  perform pg_advisory_xact_lock(hashtextextended('siteon:support:'||login_id,0));
  update private.support_sessions set ended_at=now()
    where auth_session_id=login_id and ended_at is null and expires_at<=now();
  insert into private.support_sessions (auth_session_id,actor_id,workspace_id,target_id)
    values (login_id,auth.uid(),client,member) returning * into started;
  insert into public.audit_log (workspace_id,actor_id,action,entity,entity_id,after)
    values (client,auth.uid(),'support_started','support_sessions',started.id::text,
      jsonb_build_object('target_id',member,'started_at',started.started_at,'expires_at',started.expires_at));
end;
$$;

create function public.end_support_session()
returns void language plpgsql security definer set search_path=''
as $$
declare stopped private.support_sessions%rowtype;
begin
  if private.team_role() is distinct from 'superadmin' or (auth.jwt()->>'aal') is distinct from 'aal2'
    then raise insufficient_privilege; end if;
  update private.support_sessions set ended_at=now()
    where actor_id=auth.uid() and auth_session_id::text=auth.jwt()->>'session_id' and ended_at is null
    returning * into stopped;
  if found then
    insert into public.audit_log (workspace_id,actor_id,action,entity,entity_id,before,after)
      values (stopped.workspace_id,auth.uid(),'support_ended','support_sessions',stopped.id::text,
        jsonb_build_object('target_id',stopped.target_id,'expires_at',stopped.expires_at),
        jsonb_build_object('target_id',stopped.target_id,'ended_at',stopped.ended_at));
  end if;
end;
$$;

revoke execute on function private.active_support_session() from public, anon, authenticated;
revoke execute on function public.current_support_session(),
  public.start_support_session(uuid,uuid),public.end_support_session() from public, anon;
grant execute on function public.current_support_session(),
  public.start_support_session(uuid,uuid),public.end_support_session() to authenticated;
