alter table public.analytics_daily add column viber_clicks integer not null default 0 check(viber_clicks>=0),
  add column telegram_clicks integer not null default 0 check(telegram_clicks>=0);

create function private.live_tenant_workspace(tenant uuid, revision uuid)
returns uuid language sql stable security definer set search_path=''
as $$
  select s.workspace_id from public.sites s where s.id=tenant and s.status='live' and revision=(
    select id from public.site_versions where site_id=s.id order by created_at desc,id desc limit 1
  )
$$;

create function public.track_tenant_contact(tenant uuid, revision uuid, event text)
returns void language plpgsql security definer set search_path=''
as $$
declare workspace uuid := private.live_tenant_workspace(tenant,revision);
begin
  if workspace is null or event not in ('call','whatsapp','viber','telegram') or event is null
    then raise exception 'Invalid contact event' using errcode='22023'; end if;
  insert into public.analytics_daily(workspace_id,site_id,date,call_clicks,whatsapp_clicks,viber_clicks,telegram_clicks)
  values(workspace,tenant,(now() at time zone 'Asia/Yerevan')::date,
    (event='call')::int,(event='whatsapp')::int,(event='viber')::int,(event='telegram')::int)
  on conflict(site_id,date) do update set
    call_clicks=analytics_daily.call_clicks+excluded.call_clicks,
    whatsapp_clicks=analytics_daily.whatsapp_clicks+excluded.whatsapp_clicks,
    viber_clicks=analytics_daily.viber_clicks+excluded.viber_clicks,
    telegram_clicks=analytics_daily.telegram_clicks+excluded.telegram_clicks;
end
$$;

create function public.submit_tenant_lead(tenant uuid, revision uuid, slug text, locale text,
  lead_name text, lead_phone text, message text, tracking jsonb, fingerprint text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare workspace uuid := private.live_tenant_workspace(tenant,revision);
  normalized text := regexp_replace(coalesce(lead_phone,''),'[^+0-9]','','g');
  lead uuid;
begin
  if workspace is null or not exists(
    select 1 from public.site_versions v cross join lateral jsonb_array_elements(v.snapshot->'pages') p
    cross join lateral jsonb_array_elements(p->'blocks') b
    where v.id=revision and p->>'slug'=slug and coalesce(p->>'locale','hy')=locale
      and b->>'type'='booking' and b->'enabled'='true'::jsonb
  ) or length(coalesce(btrim(lead_name),'')) not between 1 and 120
    or normalized !~ '^\+?[0-9]{7,15}$' or length(coalesce(message,''))>1000
    or jsonb_typeof(tracking) is distinct from 'object' or pg_column_size(tracking)>4096
    then raise exception 'Invalid lead' using errcode='22023'; end if;

  perform pg_advisory_xact_lock(hashtextextended('tenant:phone:'||workspace||':'||normalized,0));
  if (select count(*) from public.leads where workspace_id=workspace and source='form'
      and phone=normalized and created_at>now()-interval '1 hour')>=3
    then raise exception 'Rate limit' using errcode='PT429'; end if;
  if fingerprint is not null then
    perform pg_advisory_xact_lock(hashtextextended('tenant:intake:'||workspace||':'||fingerprint,0));
    if (select count(*) from public.leads where workspace_id=workspace and source='form'
        and intake_fingerprint=fingerprint and created_at>now()-interval '1 hour')>=30
      then raise exception 'Rate limit' using errcode='PT429'; end if;
  end if;

  insert into public.leads(workspace_id,name,phone,source,page,utm,stage_id,intake,intake_fingerprint)
  values(workspace,btrim(lead_name),normalized,'form','/'||(case when locale='hy' then '' else locale||'/' end)||slug,
    tracking,(select id from public.pipeline_stages where workspace_id=workspace order by "order" limit 1),
    jsonb_build_object('site_id',tenant,'message',coalesce(message,''),'consent_at',now()),fingerprint)
  returning id into lead;
  insert into public.analytics_daily(workspace_id,site_id,date,leads)
    values(workspace,tenant,(now() at time zone 'Asia/Yerevan')::date,1)
  on conflict(site_id,date) do update set leads=analytics_daily.leads+1;
  return lead;
end
$$;

revoke execute on function private.live_tenant_workspace(uuid,uuid) from public,anon,authenticated;
revoke execute on function public.track_tenant_contact(uuid,uuid,text),
  public.submit_tenant_lead(uuid,uuid,text,text,text,text,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.track_tenant_contact(uuid,uuid,text),
  public.submit_tenant_lead(uuid,uuid,text,text,text,text,text,jsonb,text) to service_role;
