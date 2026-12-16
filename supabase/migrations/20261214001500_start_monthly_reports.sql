update public.plans
set limits=limits || '{"geo":true,"crm":true,"crm_reminders":true,"crm_tags":true,"crm_contacts":true,"crm_export":true,"crm_source_stats":true,"crm_users":3}'::jsonb
where code='start';

create table private.tenant_page_daily (
  site_id uuid not null references public.sites on delete cascade,
  day date not null,
  path text not null,
  visits bigint not null default 1 check(visits>0),
  primary key (site_id,day,path)
);
alter table private.tenant_page_daily enable row level security;

create function public.track_tenant_view(tenant uuid, revision uuid, slug text, locale text, fingerprint text)
returns void language plpgsql security definer set search_path='' as $$
declare workspace uuid:=private.live_tenant_workspace(tenant,revision);
  day_key date:=(statement_timestamp() at time zone 'Asia/Yerevan')::date;
  minute_key timestamptz:=date_trunc('minute',statement_timestamp());
  page_path text;
begin
  if workspace is null or fingerprint is null or fingerprint !~ '^[0-9a-f]{64}$'
    or not exists (
      select 1 from public.site_versions v cross join lateral jsonb_array_elements(v.snapshot->'pages') p
      where v.id=revision and p->>'slug'=slug and coalesce(p->>'locale','hy')=locale
    ) then raise invalid_parameter_value; end if;

  -- The caller namespaces view fingerprints separately from contact clicks.
  insert into private.tenant_contact_limits(site_id,fingerprint,minute_start,clicks)
    values(tenant,fingerprint,minute_key,1)
  on conflict on constraint tenant_contact_limits_pkey do update
    set clicks=tenant_contact_limits.clicks+1 where tenant_contact_limits.clicks<20;
  if not found then raise exception 'Rate limit' using errcode='PT429'; end if;
  delete from private.tenant_contact_limits where minute_start<minute_key-interval '1 minute';

  page_path:='/'||(case when locale='hy' then '' else locale||case when slug='' then '' else '/' end end)||slug;
  insert into private.tenant_page_daily(site_id,day,path) values(tenant,day_key,page_path)
  on conflict(site_id,day,path) do update set visits=tenant_page_daily.visits+1;
  insert into public.analytics_daily(workspace_id,site_id,date,visits) values(workspace,tenant,day_key,1)
  on conflict(site_id,date) do update set visits=analytics_daily.visits+1;
end
$$;
revoke execute on function public.track_tenant_view(uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.track_tenant_view(uuid,uuid,text,text,text) to service_role;

create table public.monthly_site_reports (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  site_id uuid not null,
  month date not null check(extract(day from month)=1),
  metrics jsonb not null,
  previous_metrics jsonb not null,
  generated_at timestamptz not null default now(),
  unique(site_id,month),
  foreign key(workspace_id,site_id) references public.sites(workspace_id,id) on delete cascade
);
create index monthly_site_reports_workspace on public.monthly_site_reports(workspace_id,month desc);
alter table public.monthly_site_reports enable row level security;
revoke all on public.monthly_site_reports from anon,authenticated;
grant select on public.monthly_site_reports to authenticated;
create policy monthly_reports_members on public.monthly_site_reports
  for select to authenticated using ((select private.is_member(workspace_id)));

create index leads_site_report_attribution
  on public.leads(workspace_id,(intake->>'site_id'),created_at) where intake ? 'site_id';

create function private.site_month_metrics(tenant uuid, workspace uuid, month_start date)
returns jsonb language sql stable set search_path='' as $$
  with boundary as (
    select (month_start+interval '1 month')::date month_end
  ), analytics as (
    select coalesce(sum(a.visits),0) visits,coalesce(sum(a.call_clicks),0) calls,
      coalesce(sum(a.whatsapp_clicks),0) whatsapp,coalesce(sum(a.viber_clicks),0) viber,
      coalesce(sum(a.telegram_clicks),0) telegram
    from public.analytics_daily a,boundary b where a.site_id=tenant
      and a.date>=month_start and a.date<b.month_end
  ), sources as (
    select l.source,count(*) total from public.leads l,boundary b
    where l.workspace_id=workspace and l.intake ? 'site_id' and l.intake->>'site_id'=tenant::text
      and l.created_at>=month_start::timestamp at time zone 'Asia/Yerevan'
      and l.created_at<b.month_end::timestamp at time zone 'Asia/Yerevan'
    group by l.source
  ), pages as (
    select p.path,sum(p.visits) visits from private.tenant_page_daily p,boundary b
    where p.site_id=tenant and p.day>=month_start and p.day<b.month_end
    group by p.path order by visits desc,p.path limit 5
  )
  select to_jsonb(a)||jsonb_build_object(
    'leads',coalesce((select sum(total) from sources),0),
    'sources',coalesce((select jsonb_object_agg(source,total) from sources),'{}'::jsonb),
    'top_pages',coalesce((select jsonb_agg(to_jsonb(p) order by p.visits desc,p.path) from pages p),'[]'::jsonb),
    'full_month',exists(select 1 from private.tenant_page_daily p where p.site_id=tenant and p.day<=month_start)
  ) from analytics a
$$;
revoke execute on function private.site_month_metrics(uuid,uuid,date) from public,anon,authenticated;

create function public.run_siteon_monthly_reports(as_of date default (now() at time zone 'Asia/Yerevan')::date)
returns integer language plpgsql security definer set search_path='' as $$
declare report_month date:=(date_trunc('month',as_of::timestamp)-interval '1 month')::date;
  previous_month date:=(report_month-interval '1 month')::date;
  generated integer;
begin
  if as_of is null or as_of>(now() at time zone 'Asia/Yerevan')::date then raise invalid_parameter_value; end if;
  if extract(day from as_of)<>1 then return 0; end if;

  with inserted as (
    insert into public.monthly_site_reports(workspace_id,site_id,month,metrics,previous_metrics)
    select s.workspace_id,s.id,report_month,private.site_month_metrics(s.id,s.workspace_id,report_month),
      private.site_month_metrics(s.id,s.workspace_id,previous_month)
    from public.sites s
    where s.status='live' and not exists (
      select 1 from public.monthly_site_reports r where r.site_id=s.id and r.month=report_month
    )
    on conflict(site_id,month) do nothing
    returning id,workspace_id
  ), queued as (
    insert into private.notification_jobs(kind,entity_id)
    select 'monthly_report',i.id from inserted i join public.workspaces w on w.id=i.workspace_id
    where not w.is_test and not w.is_internal
    on conflict(kind,entity_id) do nothing
  )
  select count(*)::integer into generated from inserted;
  return generated;
end
$$;
revoke execute on function public.run_siteon_monthly_reports(date) from public,anon,authenticated;
grant execute on function public.run_siteon_monthly_reports(date) to service_role;

create or replace function private.notification_details(kind text,entity uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if kind='monthly_report' then
    return (
      select jsonb_build_object('name',s.name,'month',r.month,'metrics',r.metrics,'chat',d.chat_id,'email',owner.email)
      from public.monthly_site_reports r join public.sites s on s.id=r.site_id
      join public.workspaces w on w.id=r.workspace_id
      left join private.telegram_destinations d on d.workspace_id=r.workspace_id
      left join lateral (
        select u.email from public.workspace_members m join auth.users u on u.id=m.user_id
        where m.workspace_id=r.workspace_id and m.role='owner' and u.email_confirmed_at is not null
        order by m.user_id limit 1
      ) owner on true
      where r.id=entity and not w.is_test and not w.is_internal
    );
  end if;
  return (select jsonb_build_object('name',l.name,'phone',l.phone,'chat',d.chat_id,'email',owner.email,'skip',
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
  where l.id=entity);
end
$$;
