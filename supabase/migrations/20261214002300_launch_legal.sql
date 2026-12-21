create table private.privacy_policies (
  version text primary key, body text not null, published_at timestamptz not null default clock_timestamp()
);
create table private.company_contacts (
  singleton boolean primary key default true check(singleton),
  email text not null, phone text not null, whatsapp text not null, telegram text not null
);
alter table private.privacy_policies enable row level security;
alter table private.company_contacts enable row level security;
alter table private.onboardings add column privacy_version text references private.privacy_policies(version);

create or replace function public.onboarding_contract(requested text default null) returns jsonb
language sql stable security definer set search_path='' as $$
  select to_jsonb(t) from private.onboarding_terms t where requested is null or t.version=requested
  order by t.published_at desc,t.version desc limit 1
$$;
create function public.marketing_privacy(requested text default null) returns jsonb
language sql stable security definer set search_path='' as $$
  select to_jsonb(p) from private.privacy_policies p where requested is null or p.version=requested
  order by p.published_at desc,p.version desc limit 1
$$;
create function public.marketing_contacts() returns jsonb
language sql stable security definer set search_path='' as $$
  select to_jsonb(c)-'singleton' from private.company_contacts c
$$;
create function public.publish_marketing_privacy(version text, body text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  if coalesce(version,'') !~ '^[A-Za-z0-9._-]{1,40}$'
    or length(btrim(coalesce(body,''))) not between 1 and 24000 then raise invalid_parameter_value; end if;
  insert into private.privacy_policies(version,body) values(version,btrim(body));
  insert into public.audit_log(actor_id,action,entity,after)
  values(auth.uid(),'publish','privacy_policy',jsonb_build_object('version',version));
end
$$;
create function public.save_marketing_contacts(email text, phone text, whatsapp text, telegram text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  if email is null or phone is null or whatsapp is null or telegram is null or length(email)>254
    or (email<>'' and email !~ '^[^[:space:]@?&#]+@[^[:space:]@?&#]+\.[^[:space:]@?&#]+$')
    or (phone<>'' and phone !~ '^\+[0-9]{7,15}$')
    or (whatsapp<>'' and whatsapp !~ '^[0-9]{7,15}$')
    or (telegram<>'' and telegram !~ '^[A-Za-z][A-Za-z0-9_]{4,31}$') then raise invalid_parameter_value; end if;
  insert into private.company_contacts(email,phone,whatsapp,telegram) values(email,phone,whatsapp,telegram)
  on conflict(singleton) do update set email=excluded.email,phone=excluded.phone,whatsapp=excluded.whatsapp,telegram=excluded.telegram;
  insert into public.audit_log(actor_id,action,entity) values(auth.uid(),'update','company_contacts');
end
$$;
revoke execute on function public.publish_marketing_privacy(text,text),public.save_marketing_contacts(text,text,text,text) from public,anon;
grant execute on function public.publish_marketing_privacy(text,text),public.save_marketing_contacts(text,text,text,text) to authenticated;
revoke execute on function public.marketing_privacy(text),public.marketing_contacts() from public;
grant execute on function public.marketing_privacy(text),public.marketing_contacts() to anon,authenticated,service_role;

drop function public.register_start_offer(uuid,text,text,text,jsonb,jsonb,text,text,boolean);
create or replace function public.start_offer() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('price',p.price_amd,'version',public.onboarding_contract()->>'version',
    'privacy_version',public.marketing_privacy()->>'version','ready',exists(select 1 from private.onboarding_payment_settings))
  from public.plans p where p.code='start'
$$;

create function public.register_start_offer(
  request_id uuid, lead_name text, lead_phone text, lead_email text,
  tracking jsonb, details jsonb, fingerprint text, version text, agreed boolean, accepted_privacy text
) returns uuid
language plpgsql security definer set search_path='' as $$
declare ticket uuid; start_plan uuid;
begin
  if request_id is null then raise invalid_parameter_value; end if;
  -- Browser retries of the same form share a single lead and subscription.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(request_id::text,0));
  select o.token into ticket from private.onboardings o join public.leads l on l.id=o.lead_id
    where o.request_id=register_start_offer.request_id and o.expires_at>now()
      and lower(l.email)=lower(lead_email) and l.phone=lead_phone;
  if found then return ticket; end if;
  if accepted_privacy is null or accepted_privacy is distinct from (public.marketing_privacy()->>'version')
    then raise invalid_parameter_value; end if;
  select p.id into strict start_plan from public.plans p where p.code='start';
  ticket:=public.begin_onboarding(lead_name,lead_phone,lead_email,tracking,coalesce(details,'{}'::jsonb)-'plan',fingerprint);
  perform public.complete_onboarding(ticket,start_plan,version,agreed);
  update private.onboardings set request_id=register_start_offer.request_id,privacy_version=accepted_privacy where token=ticket;
  return ticket;
end
$$;

-- The public intake has one server-selected plan. Existing confirmation tickets remain valid.
revoke execute on function public.start_offer(),
  public.register_start_offer(uuid,text,text,text,jsonb,jsonb,text,text,boolean,text) from public,anon,authenticated;
grant execute on function public.start_offer(),
  public.register_start_offer(uuid,text,text,text,jsonb,jsonb,text,text,boolean,text) to service_role;
