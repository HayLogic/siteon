-- public.templates is the catalog. Only the selection fields are public.
create function public.industry_catalog() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'templates',coalesce(jsonb_agg(jsonb_build_object('id',id,'industry',industry,'name',name)
      order by name,industry),'[]'::jsonb),
    'other',jsonb_build_object('industry','other','name','Այլ','template','beauty'))
  from public.templates
$$;
revoke execute on function public.industry_catalog() from public;
grant execute on function public.industry_catalog() to anon,authenticated,service_role;

create or replace function public.complete_onboarding(ticket uuid, selected_plan uuid, version text, agreed boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare flow private.onboardings%rowtype; lead public.leads%rowtype; plan public.plans%rowtype;
  manager uuid; workspace uuid; subscription uuid; payment uuid; invite uuid;
begin
  select * into strict flow from private.onboardings where token=ticket and expires_at>now() for update;
  if flow.payment_id is not null then return flow.payment_id; end if;
  if agreed is distinct from true or version is null or version is distinct from (public.onboarding_contract()->>'version')
    or not exists(select 1 from private.onboarding_payment_settings) then raise invalid_parameter_value; end if;
  select * into strict plan from public.plans where id=selected_plan and coalesce((limits->>'pages')::int,0)>0;
  select * into strict lead from public.leads where id=flow.lead_id;
  if exists(select 1 from auth.users a join public.users u on u.id=a.id
      where lower(a.email)=lower(lead.email) and u.role not in ('owner','staff')) then raise invalid_parameter_value; end if;
  select u.id into manager from public.users u where u.role='manager'
  order by (select count(*) from public.tasks t where t.manager_id=u.id and not t.done),u.id limit 1;
  if manager is null then
    select id into manager from public.users where role='superadmin' order by id limit 1;
  end if;
  if manager is null then raise exception 'No onboarding manager' using errcode='PT503'; end if;
  insert into public.workspaces(name,industry,phone,address,instagram,utm_source,manager_id)
    values(lead.name,lead.intake->>'industry',lead.phone,lead.intake->>'address',lead.intake->>'instagram',
    lead.utm->>'utm_source',manager) returning id into workspace;
  insert into public.subscriptions(workspace_id,plan_id,status,price_amd) values(workspace,plan.id,'pending',plan.price_amd) returning id into subscription;
  insert into public.payments(workspace_id,subscription_id,amount,due_at)
    values(workspace,subscription,plan.price_amd,(now() at time zone 'Asia/Yerevan')::date) returning id into payment;
  insert into public.tasks(workspace_id,kind,text,due_at,manager_id)
    values(workspace,'build_site','Ստեղծել նոր հաճախորդի կայքը · '||lead.name||
      case when lead.intake->>'industry'=public.industry_catalog()#>>'{other,industry}'
        then ' · ոլորտը նշված չէ' else '' end,now()+interval '2 days',manager);
  insert into public.cabinet_staff_invites(workspace_id,email,membership_role)
    values(workspace,lower(lead.email),'owner') returning id into invite;
  insert into private.notification_jobs(kind,entity_id) values('owner_invite',invite);
  update private.onboardings set workspace_id=workspace,subscription_id=subscription,payment_id=payment,
    terms_version=version,accepted_at=now(),expires_at=now()+interval '7 days' where token=ticket;
  return payment;
end
$$;

create or replace function public.register_start_offer(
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
  if (details->>'industry') is distinct from (public.industry_catalog()#>>'{other,industry}')
    and not exists(select 1 from public.templates t where t.industry=details->>'industry')
  then raise exception 'Unknown industry' using errcode='PT422'; end if;
  select p.id into strict start_plan from public.plans p where p.code='start';
  ticket:=public.begin_onboarding(lead_name,lead_phone,lead_email,tracking,coalesce(details,'{}'::jsonb)-'plan',fingerprint);
  perform public.complete_onboarding(ticket,start_plan,version,agreed);
  update private.onboardings set request_id=register_start_offer.request_id,privacy_version=accepted_privacy where token=ticket;
  return ticket;
end
$$;
