create table private.tenant_contact_limits (
  site_id uuid not null references public.sites on delete cascade,
  fingerprint text not null,
  minute_start timestamptz not null,
  clicks integer not null check (clicks between 1 and 20),
  primary key (site_id,fingerprint,minute_start)
);
create index tenant_contact_limits_expiry on private.tenant_contact_limits(minute_start);
alter table private.tenant_contact_limits enable row level security;

drop function public.track_tenant_contact(uuid,uuid,text);
create function public.track_tenant_contact(tenant uuid, revision uuid, event text, fingerprint text)
returns void language plpgsql security definer set search_path=''
as $$
declare workspace uuid := private.live_tenant_workspace(tenant,revision);
  current_minute timestamptz := date_trunc('minute',statement_timestamp());
begin
  if workspace is null or event not in ('call','whatsapp','viber','telegram') or event is null
    then raise exception 'Invalid contact event' using errcode='22023'; end if;
  if fingerprint is null or fingerprint !~ '^[0-9a-f]{64}$'
    then raise exception 'Invalid contact fingerprint' using errcode='22023'; end if;

  insert into private.tenant_contact_limits(site_id,fingerprint,minute_start,clicks)
    values(tenant,fingerprint,current_minute,1)
  on conflict on constraint tenant_contact_limits_pkey do update
    set clicks=tenant_contact_limits.clicks+1 where tenant_contact_limits.clicks<20;
  if not found then raise exception 'Rate limit' using errcode='PT429'; end if;
  delete from private.tenant_contact_limits
    where tenant_contact_limits.minute_start < date_trunc('minute',statement_timestamp()) - interval '1 minute';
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

revoke execute on function public.track_tenant_contact(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.track_tenant_contact(uuid,uuid,text,text) to service_role;
