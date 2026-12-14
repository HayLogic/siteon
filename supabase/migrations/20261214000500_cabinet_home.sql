create function private.cabinet_role(workspace uuid)
returns public.account_role language sql stable security definer set search_path=''
as $$
  select m.role from public.workspace_members m
  where m.workspace_id=workspace and m.user_id=(select auth.uid())
    and private.team_role() in ('owner','staff') and private.is_member(workspace)
$$;
revoke execute on function private.cabinet_role(uuid) from public, anon, authenticated;

create function public.cabinet_month(workspace uuid, site uuid default null)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare totals jsonb;
  first_day date := date_trunc('month',now() at time zone 'Asia/Yerevan')::date;
begin
  if private.cabinet_role(workspace) is null then raise insufficient_privilege; end if;
  if site is not null and not exists(select 1 from public.sites s where s.id=site and s.workspace_id=workspace)
    then raise no_data_found; end if;
  select jsonb_build_object('visits',coalesce(sum(a.visits),0),'leads',coalesce(sum(a.leads),0),
    'calls',coalesce(sum(a.call_clicks),0),'whatsapp',coalesce(sum(a.whatsapp_clicks),0))
  into totals from public.analytics_daily a where a.workspace_id=workspace
    and (site is null or a.site_id=site) and a.date>=first_day and a.date<(first_day+interval '1 month')::date;
  return totals;
end
$$;
revoke execute on function public.cabinet_month(uuid,uuid) from public,anon;
grant execute on function public.cabinet_month(uuid,uuid) to authenticated;
