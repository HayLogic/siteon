create function public.update_workspace(client uuid, new_status public.workspace_status, manager uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  if manager is not null and not exists (
    select 1 from public.users where id = manager and role in ('manager','superadmin')
  ) then raise exception 'Invalid manager' using errcode = '22023'; end if;
  update public.workspaces set
    manager_id = manager, status = new_status,
    ended_at = case when new_status = 'ended' then coalesce(ended_at, now()) else null end
  where id = client;
  if not found then raise no_data_found; end if;
end;
$$;

create function public.schedule_plan(client uuid, subscription uuid, plan uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  update public.subscriptions set
    pending_plan_id = case when plan = plan_id then null else plan end,
    pending_plan_at = case when plan = plan_id then null else next_charge_at end
  where id = subscription and workspace_id = client and status in ('active','unpaid','suspended')
    and next_charge_at is not null
    and exists (select 1 from public.plans p where p.id = plan and (p.code <> 'crm_only' or site_id is null));
  if not found then raise no_data_found; end if;
end;
$$;

create function public.add_client_note(client uuid, message text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  if message is null or length(btrim(message)) not between 1 and 2000 then
    raise exception 'Invalid note' using errcode = '22023';
  end if;
  insert into public.notes (workspace_id,text,author_id) values (client,btrim(message),auth.uid());
end;
$$;

revoke all on function public.update_workspace(uuid,public.workspace_status,uuid),
  public.schedule_plan(uuid,uuid,uuid), public.add_client_note(uuid,text) from public, anon;
grant execute on function public.update_workspace(uuid,public.workspace_status,uuid),
  public.schedule_plan(uuid,uuid,uuid), public.add_client_note(uuid,text) to authenticated;
