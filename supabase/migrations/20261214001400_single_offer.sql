alter table private.onboardings add column request_id uuid unique;

create function public.start_offer() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('price',p.price_amd,'version',public.onboarding_contract()->>'version',
    'ready',exists(select 1 from private.onboarding_payment_settings))
  from public.plans p where p.code='start'
$$;

create function public.register_start_offer(
  request_id uuid, lead_name text, lead_phone text, lead_email text,
  tracking jsonb, details jsonb, fingerprint text, version text, agreed boolean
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
  select p.id into strict start_plan from public.plans p where p.code='start';
  ticket:=public.begin_onboarding(lead_name,lead_phone,lead_email,tracking,coalesce(details,'{}'::jsonb)-'plan',fingerprint);
  perform public.complete_onboarding(ticket,start_plan,version,agreed);
  update private.onboardings set request_id=register_start_offer.request_id where token=ticket;
  return ticket;
end
$$;

-- The public intake has one server-selected plan. Existing confirmation tickets remain valid.
revoke execute on function public.start_offer(),
  public.register_start_offer(uuid,text,text,text,jsonb,jsonb,text,text,boolean) from public,anon,authenticated;
grant execute on function public.start_offer(),
  public.register_start_offer(uuid,text,text,text,jsonb,jsonb,text,text,boolean) to service_role;

create table private.cabinet_features (
  name text primary key,
  enabled boolean not null default false
);
alter table private.cabinet_features enable row level security;
insert into private.cabinet_features (name) values ('multi_plans');

create function public.cabinet_multi_plans() returns boolean
language sql stable security definer set search_path='' as $$
  select coalesce((select enabled from private.cabinet_features where name='multi_plans'),false)
$$;
revoke execute on function public.cabinet_multi_plans() from public,anon;
grant execute on function public.cabinet_multi_plans() to authenticated;

create or replace function public.cabinet_schedule_plan(subscription uuid, plan uuid)
returns date language plpgsql security definer set search_path=''
as $$
declare current_sub public.subscriptions%rowtype; target public.plans%rowtype; requested uuid;
begin
  select * into current_sub from public.subscriptions where id=subscription for update;
  if private.cabinet_role(current_sub.workspace_id) is distinct from 'owner' then raise insufficient_privilege; end if;
  if not public.cabinet_multi_plans() then raise insufficient_privilege; end if;
  if current_sub.status not in ('active','unpaid','suspended') or current_sub.next_charge_at is null
    then raise invalid_parameter_value; end if;
  select * into strict target from public.plans where id=plan;
  if current_sub.site_id is not null and coalesce((target.limits->>'pages')::int,0)<1
    then raise invalid_parameter_value; end if;

  requested:=case when plan<>current_sub.plan_id then plan end;
  if requested is not distinct from current_sub.pending_plan_id then return current_sub.next_charge_at; end if;
  update public.subscriptions set pending_plan_id=requested,
    pending_plan_at=case when requested is not null then current_sub.next_charge_at end where id=subscription;
  insert into public.tasks(workspace_id,site_id,text,kind,author_id,manager_id)
  values(current_sub.workspace_id,current_sub.site_id,
    case when requested is null then 'Հաճախորդը չեղարկել է փաթեթի փոփոխությունը'
      else 'Փաթեթի փոփոխության հարցում · '||target.name||' · '||current_sub.next_charge_at::text end,
    'cabinet_billing',auth.uid(),(select manager_id from public.workspaces where id=current_sub.workspace_id));
  return current_sub.next_charge_at;
end
$$;
