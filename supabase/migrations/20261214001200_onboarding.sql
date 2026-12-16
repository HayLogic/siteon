create table private.onboarding_terms (
  version text primary key, body text not null, published_at timestamptz not null default clock_timestamp()
);
create table private.onboarding_payment_settings (
  id boolean primary key default true check(id), idram text, telcell text, bank_transfer text
);
create table private.onboardings (
  token uuid primary key default gen_random_uuid(), lead_id uuid not null unique references public.leads,
  expires_at timestamptz not null default now()+interval '1 day',
  workspace_id uuid unique references public.workspaces, subscription_id uuid unique references public.subscriptions,
  payment_id uuid unique references public.payments, terms_version text references private.onboarding_terms,
  accepted_at timestamptz
);
alter table private.onboarding_terms enable row level security;
alter table private.onboarding_payment_settings enable row level security;
alter table private.onboardings enable row level security;
alter table public.cabinet_staff_invites add column membership_role public.account_role not null default 'staff'
  check(membership_role in ('owner','staff'));

create function public.set_onboarding_settings(version text, body text, idram text, telcell text, bank text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  if length(coalesce(idram,''))>1000 or length(coalesce(telcell,''))>1000 or length(coalesce(bank,''))>2000 or
    (nullif(idram,'') is not null and idram !~ '^https://[A-Za-z0-9][^[:space:]]*$') or
    (nullif(telcell,'') is not null and telcell !~ '^https://[A-Za-z0-9][^[:space:]]*$') or
    (coalesce(idram,'')='' and coalesce(telcell,'')='' and coalesce(btrim(bank),'')='') then raise invalid_parameter_value; end if;
  if nullif(version,'') is not null or nullif(body,'') is not null then
    if coalesce(version,'') !~ '^[A-Za-z0-9._-]{1,40}$' or length(coalesce(btrim(body),'')) not between 1 and 24000 then raise invalid_parameter_value; end if;
    insert into private.onboarding_terms values(version,btrim(body),clock_timestamp());
  end if;
  insert into private.onboarding_payment_settings(idram,telcell,bank_transfer)
    values(nullif(idram,''),nullif(telcell,''),nullif(btrim(bank),''))
  on conflict on constraint onboarding_payment_settings_pkey do update
    set idram=excluded.idram,telcell=excluded.telcell,bank_transfer=excluded.bank_transfer;
  insert into public.audit_log(actor_id,action,entity,after)
  values(auth.uid(),'update','onboarding_settings',jsonb_build_object('contract_version',version));
end
$$;

create function public.onboarding_contract(requested text default null) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('version',version,'body',body) from private.onboarding_terms
  where requested is null or version=requested order by published_at desc limit 1
$$;

create function public.onboarding_payment_settings() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  return (select to_jsonb(s)-'id' from private.onboarding_payment_settings s);
end
$$;

create function public.begin_onboarding(lead_name text,lead_phone text,lead_email text,tracking jsonb,details jsonb,fingerprint text)
returns uuid language plpgsql security definer set search_path='' as $$
declare ticket uuid;
begin
  if coalesce(lead_email,'') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise invalid_parameter_value; end if;
  insert into private.onboardings(lead_id) values(public.submit_start_lead(lead_name,lead_phone,lead_email,tracking,details,fingerprint))
    returning token into ticket;
  return ticket;
end
$$;

create function public.onboarding_options(ticket uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('suggested',l.intake->>'plan','contract',public.onboarding_contract(),
    'plans',(select jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'price',p.price_amd) order by p.price_amd)
      from public.plans p where coalesce((p.limits->>'pages')::int,0)>0),
    'ready',exists(select 1 from private.onboarding_payment_settings),'completed',o.accepted_at is not null)
  from private.onboardings o join public.leads l on l.id=o.lead_id where o.token=ticket and o.expires_at>now()
$$;

create function public.complete_onboarding(ticket uuid, selected_plan uuid, version text, agreed boolean)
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
    values(workspace,'build_site','Ստեղծել նոր հաճախորդի կայքը · '||lead.name,now()+interval '2 days',manager);
  insert into public.cabinet_staff_invites(workspace_id,email,membership_role)
    values(workspace,lower(lead.email),'owner') returning id into invite;
  insert into private.notification_jobs(kind,entity_id) values('owner_invite',invite);
  update private.onboardings set workspace_id=workspace,subscription_id=subscription,payment_id=payment,
    terms_version=version,accepted_at=now(),expires_at=now()+interval '7 days' where token=ticket;
  return payment;
end
$$;

create function public.onboarding_confirmation(ticket uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('payment',p.id,'amount',p.amount,'status',p.status,'contract',o.terms_version,
    'instructions',(select to_jsonb(s)-'id' from private.onboarding_payment_settings s))
  from private.onboardings o join public.payments p on p.id=o.payment_id
  where o.token=ticket and o.expires_at>now()
$$;

create function private.activate_onboarding_payment() returns trigger
language plpgsql security definer set search_path='' as $$
declare start_date date:=(new.paid_at at time zone 'Asia/Yerevan')::date;
begin
  if new.status='paid' and old.status<>'paid' and exists(select 1 from private.onboardings o where o.payment_id=new.id) then
    update public.subscriptions set status='active',contract_start=start_date,
      contract_end=(start_date+interval '1 year')::date,next_charge_at=(start_date+interval '1 month')::date,
      billing_anchor_day=extract(day from start_date)::integer where id=new.subscription_id and status='pending';
    update public.workspaces set status='building' where id=new.workspace_id and status='new';
  end if;
  return null;
end
$$;
create trigger onboarding_payment_paid after update of status on public.payments for each row execute function private.activate_onboarding_payment();

create function private.queue_billing_reminder() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into private.notification_jobs(kind,entity_id,due_at)
    values('billing',new.id,new.scheduled_for::timestamp at time zone 'Asia/Yerevan') on conflict do nothing;
  return null;
end
$$;
create trigger queue_billing_notification after insert on public.billing_reminders for each row execute function private.queue_billing_reminder();
insert into private.notification_jobs(kind,entity_id,due_at)
select 'billing',r.id,r.scheduled_for::timestamp at time zone 'Asia/Yerevan'
from public.billing_reminders r join public.payments p on p.id=r.payment_id
where r.status='queued' and p.status='pending' on conflict do nothing;

create or replace function public.notification_details(kind text,entity uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if kind='owner_invite' then
    return (select jsonb_build_object('email',i.email,'existing',exists(select 1 from auth.users u where lower(u.email)=i.email))
      from public.cabinet_staff_invites i where i.id=entity and i.membership_role='owner' and i.expires_at>now());
  elsif kind='billing' then
    return (select jsonb_build_object('chat',d.chat_id,'email',owner.email,'amount',p.amount,'due',p.due_at,
      'payment',p.id,'instructions',(select to_jsonb(s)-'id' from private.onboarding_payment_settings s))
      from public.billing_reminders r join public.payments p on p.id=r.payment_id
      left join private.telegram_destinations d on d.workspace_id=r.workspace_id
      left join lateral (select a.email from public.workspace_members m join auth.users a on a.id=m.user_id
        where m.workspace_id=r.workspace_id and m.role='owner' and a.email_confirmed_at is not null order by m.user_id limit 1) owner on true
      where r.id=entity and r.status='queued' and p.status='pending');
  end if;
  return private.notification_details(kind,entity);
end
$$;

revoke execute on function public.set_onboarding_settings(text,text,text,text,text),public.onboarding_contract(text),
  public.onboarding_payment_settings(),public.begin_onboarding(text,text,text,jsonb,jsonb,text),
  public.onboarding_options(uuid),public.complete_onboarding(uuid,uuid,text,boolean),public.onboarding_confirmation(uuid),
  private.activate_onboarding_payment(),private.queue_billing_reminder() from public,anon,authenticated;
grant execute on function public.onboarding_contract(text) to anon,authenticated,service_role;
grant execute on function public.set_onboarding_settings(text,text,text,text,text),public.onboarding_payment_settings() to authenticated;
grant execute on function public.begin_onboarding(text,text,text,jsonb,jsonb,text),public.onboarding_options(uuid),
  public.complete_onboarding(uuid,uuid,text,boolean),public.onboarding_confirmation(uuid) to service_role;
create or replace function public.cabinet_accept_staff_invite(invite uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare w uuid; pending public.cabinet_staff_invites%rowtype; recipient uuid:=auth.uid(); address text; limit_count integer;
begin
  select lower(email) into address from auth.users where id=recipient and email_confirmed_at is not null;
  if address is null then raise insufficient_privilege; end if;
  select workspace_id into w from public.cabinet_staff_invites where id=invite and email=address and expires_at>now();
  if w is null then raise insufficient_privilege; end if;
  perform 1 from public.workspaces where id=w and not is_internal for update;
  if not found then raise insufficient_privilege; end if;
  select * into pending from public.cabinet_staff_invites where id=invite and email=address and expires_at>now() for update;
  if not found then raise insufficient_privilege; end if;
  if exists(select 1 from public.workspace_members where workspace_id=w and user_id=recipient) then
    delete from public.cabinet_staff_invites where id=invite;
    return w;
  end if;
  limit_count:=coalesce(((private.cabinet_crm_plan(w)).limits->>'crm_users')::int,0);
  if pending.membership_role='staff' and (select count(*) from public.workspace_members where workspace_id=w)>=limit_count
    then raise exception 'Staff limit' using errcode='PT429'; end if;
  insert into public.users(id,name,email,role) values(recipient,split_part(address,'@',1),address,pending.membership_role) on conflict(id) do nothing;
  if not exists(select 1 from public.users u where u.id=recipient and u.role in ('owner','staff')) then raise insufficient_privilege; end if;
  if pending.membership_role='owner' then
    update public.users set role='owner' where id=recipient and role='staff';
  end if;
  insert into public.workspace_members(workspace_id,user_id,role) values(w,recipient,pending.membership_role);
  delete from public.cabinet_staff_invites where id=invite;
  return w;
end
$$;

create function private.link_onboarding_site() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  update public.subscriptions s set site_id=new.id
  from private.onboardings o where o.workspace_id=new.workspace_id and s.id=o.subscription_id
    and s.site_id is null and s.status<>'ended';
  return null;
end
$$;
revoke execute on function private.link_onboarding_site() from public,anon,authenticated;
create trigger bind_first_onboarding_site after insert on public.sites for each row execute function private.link_onboarding_site();
