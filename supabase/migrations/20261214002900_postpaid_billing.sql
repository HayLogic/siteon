alter table public.subscriptions add column postpaid boolean not null default false,
  add constraint monthly_postpaid check (not postpaid or billing_cycle='monthly');
alter table public.payments add column period_start date, add column period_end date,
  add constraint payment_service_period check (
    (period_start is null and period_end is null) or
    (period_start is not null and period_end is not null and period_end=due_at and period_start<period_end)
  );

create function private.billing_anchor(base date, anchor integer, months integer)
returns date language sql immutable strict set search_path='' as $$
  select least(month_start+anchor-1,(month_start+interval '1 month - 1 day')::date)
  from (select (date_trunc('month',base::timestamp)+make_interval(months=>months))::date as month_start) m
$$;

create function private.start_postpaid_subscription() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  starts date:=(new.published_at at time zone 'Asia/Yerevan')::date;
  anchor integer:=extract(day from starts)::integer;
begin
  update public.subscriptions s
    set postpaid=true,status='active',billing_cycle='monthly',
      contract_start=starts,contract_end=private.billing_anchor(starts,anchor,12),
      billing_anchor_day=anchor,next_charge_at=private.billing_anchor(starts,anchor,1)
    from private.onboardings o
    where o.site_id=new.id and o.approved_at is not null and o.payment_id is null
      and s.id=o.subscription_id and s.site_id=new.id and s.status='pending';
  return null;
end
$$;
create trigger start_postpaid_subscription after update of published_at on public.sites
  for each row when (old.published_at is null and new.published_at is not null)
  execute function private.start_postpaid_subscription();

create table private.billing_notices (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.subscriptions on delete cascade,
  due_at date not null,
  unique(subscription_id,due_at)
);
alter table private.billing_notices enable row level security;

create or replace function public.run_siteon_billing(as_of date default (now() at time zone 'Asia/Yerevan')::date)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  sub public.subscriptions%rowtype;
  due date; anchor_day integer;
  current_plan uuid; current_price integer; created_invoices integer:=0;
  queued_reminders integer:=0; inserted integer;
begin
  if as_of is null then raise exception 'Billing date required' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('siteon:billing',0));
  for sub in
    select s.* from public.subscriptions s join public.workspaces w on w.id=s.workspace_id
    where s.status in ('active','unpaid','suspended') and s.next_charge_at<=as_of
      and w.status<>'ended' and not w.is_internal
    order by s.id for update of s
  loop
    due:=sub.next_charge_at;
    anchor_day:=coalesce(sub.billing_anchor_day,extract(day from due)::int);
    current_plan:=sub.plan_id;
    current_price:=sub.price_amd;
    while due<=as_of and (sub.contract_end is null or (due<sub.contract_end or sub.postpaid and due=sub.contract_end)) loop
      if sub.pending_plan_at is not null and sub.pending_plan_at<=due then
        current_plan:=sub.pending_plan_id;
        select price_amd into strict current_price from public.plans where id=current_plan;
        sub.pending_plan_id:=null;
        sub.pending_plan_at:=null;
      end if;
      insert into public.payments (workspace_id,subscription_id,amount,due_at,period_start,period_end)
      values (sub.workspace_id,sub.id,current_price*case when sub.billing_cycle='annual' then 10 else 1 end,due,
        case when sub.postpaid then private.billing_anchor(due,anchor_day,-1) end,
        case when sub.postpaid then due end)
      on conflict (subscription_id,due_at) do nothing;
      get diagnostics inserted=row_count;
      created_invoices:=created_invoices+inserted;
      due:=private.billing_anchor(due,anchor_day,case when sub.billing_cycle='annual' then 12 else 1 end);
    end loop;
    update public.subscriptions set
      plan_id=current_plan,price_amd=current_price,billing_anchor_day=anchor_day,
      next_charge_at=case when sub.contract_end is null or (due<sub.contract_end or sub.postpaid and due=sub.contract_end) then due end,
      pending_plan_id=case when sub.contract_end is null or (due<sub.contract_end or sub.postpaid and due=sub.contract_end) then sub.pending_plan_id end,
      pending_plan_at=case when sub.contract_end is null or (due<sub.contract_end or sub.postpaid and due=sub.contract_end) then sub.pending_plan_at end
    where id=sub.id;
  end loop;

  insert into public.billing_reminders (workspace_id,payment_id,day_offset,scheduled_for)
  select p.workspace_id,p.id,r.day_offset,p.due_at+r.day_offset
  from public.payments p
  join public.subscriptions s on s.id=p.subscription_id and s.status in ('active','unpaid','suspended')
  join public.workspaces w on w.id=p.workspace_id and w.status<>'ended'
  cross join (values (1),(3),(7)) r(day_offset)
  where p.status='pending' and p.due_at+r.day_offset<=as_of and p.due_at+14>as_of
  on conflict (payment_id,day_offset) do nothing;
  get diagnostics queued_reminders=row_count;
  with notices as (
    insert into private.billing_notices(subscription_id,due_at)
    select s.id,s.next_charge_at
    from public.subscriptions s join public.workspaces w on w.id=s.workspace_id
    where s.postpaid and s.status in ('active','unpaid','suspended')
      and not w.is_internal and w.status<>'ended'
      and s.next_charge_at between as_of+1 and as_of+3
      and s.next_charge_at<=s.contract_end
    on conflict (subscription_id,due_at) do nothing
    returning id
  )
  insert into private.notification_jobs(kind,entity_id)
  select 'postpaid_notice',id from notices;
  perform private.sync_billing_standing(as_of);
  return jsonb_build_object('invoices_created',created_invoices,'reminders_queued',queued_reminders);
end;
$$;

create function public.billing_notice_details(notice uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('chat',d.chat_id,'email',owner.email,'due',n.due_at,
    'period_start',private.billing_anchor(n.due_at,s.billing_anchor_day,-1),
    'amount',coalesce(next_plan.price_amd,s.price_amd),
    'instructions',(select to_jsonb(settings)-'id' from private.onboarding_payment_settings settings))
  from private.billing_notices n
  join public.subscriptions s on s.id=n.subscription_id and s.next_charge_at=n.due_at
  join public.workspaces w on w.id=s.workspace_id and w.status<>'ended' and not w.is_internal
  left join public.plans next_plan on next_plan.id=s.pending_plan_id and s.pending_plan_at<=n.due_at
  left join private.telegram_destinations d on d.workspace_id=s.workspace_id
  left join lateral (
    select a.email from public.workspace_members m join auth.users a on a.id=m.user_id
      where m.workspace_id=s.workspace_id and m.role='owner' and a.email_confirmed_at is not null
      order by m.user_id limit 1
  ) owner on true
  where n.id=notice and s.status in ('active','unpaid','suspended')
    and n.due_at>(now() at time zone 'Asia/Yerevan')::date
$$;
revoke execute on function public.billing_notice_details(uuid) from public,anon,authenticated;
grant execute on function public.billing_notice_details(uuid) to service_role;
