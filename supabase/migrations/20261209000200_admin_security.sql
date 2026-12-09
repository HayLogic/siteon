create function private.team_role() returns public.account_role
language sql stable security definer set search_path = ''
as $$ select role from public.users where id = (select auth.uid()) $$;

create function private.is_team() returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce(private.team_role() in ('superadmin','manager') and (select auth.jwt()->>'aal') = 'aal2', false) $$;

create function private.is_member(workspace uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members
    where workspace_id = workspace and user_id = (select auth.uid())
  )
$$;

create function public.admin_role() returns public.account_role
language sql stable security invoker set search_path = ''
as $$ select private.team_role() $$;

revoke all on schema private from public;
grant usage on schema private to authenticated;
revoke execute on function private.team_role(), private.is_team(), private.is_member(uuid),
  public.admin_role() from public, anon;
grant execute on function private.team_role(), private.is_team(), private.is_member(uuid),
  public.admin_role() to authenticated;

create function private.record_change() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  previous jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  updated jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  row_data jsonb := coalesce(updated, previous);
  workspace uuid := case when tg_table_name = 'workspaces' then (row_data->>'id')::uuid
                         else (row_data->>'workspace_id')::uuid end;
begin
  if tg_op = 'UPDATE' and previous = updated then return null; end if;
  insert into public.audit_log (workspace_id, actor_id, action, entity, entity_id, before, after)
  values (workspace, auth.uid(), lower(tg_op), tg_table_name,
    coalesce(row_data->>'id', row_data->>'user_id', row_data->>'site_id'), previous, updated);
  return null;
end;
$$;
revoke execute on function private.record_change() from public, anon, authenticated;

do $$
declare
  relation text;
begin
  foreach relation in array array[
    'workspaces','users','workspace_members','plans','subscriptions','payments','templates',
    'sites','pages','site_versions','leads','pipeline_stages','contacts','notes','tasks',
    'change_requests','analytics_daily','audit_log'
  ] loop
    execute format('alter table public.%I enable row level security', relation);
    execute format('revoke all on public.%I from anon, authenticated', relation);
    execute format('grant select on public.%I to authenticated', relation);
    if relation <> 'audit_log' then
      execute format('create trigger audit_changes after insert or update or delete on public.%I for each row execute function private.record_change()', relation);
    end if;
    if relation not in ('audit_log','users','plans','templates','workspace_members','workspaces') then
      execute format('create index on public.%I (workspace_id)', relation);
      execute format('create policy workspace_read on public.%I for select to authenticated using ((select private.is_team()) or private.is_member(workspace_id))', relation);
    end if;
  end loop;
end;
$$;

create policy workspace_read on public.workspaces for select to authenticated
using ((select private.is_team()) or private.is_member(id));
create policy team_or_self on public.users for select to authenticated
using ((select private.is_team()) or id = (select auth.uid()));
create policy membership_read on public.workspace_members for select to authenticated
using ((select private.is_team()) or (user_id = (select auth.uid()) and private.is_member(workspace_id)));
create policy catalog_read on public.plans for select to authenticated using (true);
create policy catalog_read on public.templates for select to authenticated using (true);
create policy team_audit_read on public.audit_log for select to authenticated using ((select private.is_team()));

-- Step A is read-only from the API. Grant mutation privileges alongside each workflow.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('workspace-assets','workspace-assets',false,10485760,array['image/jpeg','image/png','image/webp','image/gif','image/avif']);

create policy workspace_asset_read on storage.objects for select to authenticated
using (
  bucket_id = 'workspace-assets' and (
    (select private.is_team()) or private.is_member(
      case when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      then (storage.foldername(name))[1]::uuid end
    )
  )
);
