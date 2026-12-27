alter table public.payments add column line_items jsonb not null default '[]'
  check(jsonb_typeof(line_items)='array');

create function private.language_invoice_lines(site uuid, due date, base integer) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_array(jsonb_build_object('kind','base','amount',base)) ||
    coalesce(jsonb_agg(jsonb_build_object('kind','language','locale',p.locale,'amount',p.price_amd) order by p.locale),'[]')
  from private.language_addon_periods p where p.site_id=site and p.starts_on<due
    and (p.ends_on is null or p.ends_on>due)
$$;
create function private.language_invoice_total(lines jsonb) returns integer
language sql immutable set search_path='' as $$
  select coalesce(sum((item->>'amount')::integer),0)::integer from jsonb_array_elements(lines) item
$$;
create function public.next_subscription_invoice(subscription uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare s public.subscriptions%rowtype; lines jsonb; base integer;
begin
  select * into strict s from public.subscriptions where id=subscription;
  if not private.is_team() and private.cabinet_role(s.workspace_id) is distinct from 'owner' then raise insufficient_privilege; end if;
  if s.next_charge_at is null then return null; end if;
  select p.price_amd into base from public.plans p where p.id=s.pending_plan_id and s.pending_plan_at<=s.next_charge_at;
  lines:=private.language_invoice_lines(case when s.billing_cycle='monthly' then s.site_id end,s.next_charge_at,
    coalesce(base,s.price_amd)*case when s.billing_cycle='annual' then 10 else 1 end);
  return jsonb_build_object('line_items',lines,'amount',private.language_invoice_total(lines));
end
$$;
revoke execute on function public.next_subscription_invoice(uuid) from public,anon;
grant execute on function public.next_subscription_invoice(uuid) to authenticated;

create or replace function public.run_siteon_billing(as_of date default (now() at time zone 'Asia/Yerevan')::date)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  sub public.subscriptions%rowtype;
  due date; anchor_day integer;
  current_plan uuid; current_price integer; created_invoices integer:=0;
  queued_reminders integer:=0; inserted integer; lines jsonb;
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
      lines:=private.language_invoice_lines(case when sub.billing_cycle='monthly' then sub.site_id end,due,
        current_price*case when sub.billing_cycle='annual' then 10 else 1 end);
      insert into public.payments (workspace_id,subscription_id,amount,due_at,period_start,period_end,line_items)
      values (sub.workspace_id,sub.id,private.language_invoice_total(lines),due,
        case when sub.postpaid then private.billing_anchor(due,anchor_day,-1) end,
        case when sub.postpaid then due end,lines)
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
  return jsonb_build_object('invoices_created',created_invoices,'reminders_queued',queued_reminders,
    'handover_tasks_created',private.queue_handover_tasks(as_of));
end;
$$;


create or replace function public.billing_notice_details(notice uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('chat',d.chat_id,'email',owner.email,'due',n.due_at,
    'period_start',private.billing_anchor(n.due_at,s.billing_anchor_day,-1),
    'amount',private.language_invoice_total(invoice.lines),'line_items',invoice.lines,
    'instructions',(select to_jsonb(settings)-'id' from private.onboarding_payment_settings settings))
  from private.billing_notices n
  join public.subscriptions s on s.id=n.subscription_id and s.next_charge_at=n.due_at
  join public.workspaces w on w.id=s.workspace_id and w.status<>'ended' and not w.is_internal
  left join public.plans next_plan on next_plan.id=s.pending_plan_id and s.pending_plan_at<=n.due_at
  cross join lateral (select private.language_invoice_lines(s.site_id,n.due_at,coalesce(next_plan.price_amd,s.price_amd)) as lines) invoice
  left join private.telegram_destinations d on d.workspace_id=s.workspace_id
  left join lateral (
    select a.email from public.workspace_members m join auth.users a on a.id=m.user_id
      where m.workspace_id=s.workspace_id and m.role='owner' and a.email_confirmed_at is not null
      order by m.user_id limit 1
  ) owner on true
  where n.id=notice and s.status in ('active','unpaid','suspended')
    and n.due_at>(now() at time zone 'Asia/Yerevan')::date
$$;

create or replace function public.notification_details(kind text,entity uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if kind='owner_invite' then
    return (select jsonb_build_object('email',i.email,'existing',exists(select 1 from auth.users u where lower(u.email)=i.email))
      from public.cabinet_staff_invites i where i.id=entity and i.membership_role='owner' and i.expires_at>now());
  elsif kind='billing' then
    return (select jsonb_build_object('chat',d.chat_id,'email',owner.email,'amount',p.amount,'due',p.due_at,
      'reference',p.reference_code,'line_items',p.line_items,'instructions',(select to_jsonb(s)-'id' from private.onboarding_payment_settings s))
      from public.billing_reminders r join public.payments p on p.id=r.payment_id
      left join private.telegram_destinations d on d.workspace_id=r.workspace_id
      left join lateral (select a.email from public.workspace_members m join auth.users a on a.id=m.user_id
        where m.workspace_id=r.workspace_id and m.role='owner' and a.email_confirmed_at is not null order by m.user_id limit 1) owner on true
      where r.id=entity and r.status='queued' and p.status='pending');
  elsif kind='payment_review_requested' then
    return (select jsonb_build_object('reference',p.reference_code,'workspace',w.name)
      from public.payment_reviews r join public.payments p on p.id=r.payment_id
      join public.workspaces w on w.id=r.workspace_id where r.id=entity and r.status='awaiting');
  elsif kind in ('payment_review_confirmed','payment_review_rejected') then
    return (select jsonb_build_object('reference',p.reference_code,'reason',r.reason,
      'chat',case when m.role='owner' then d.chat_id end,'email',u.email)
      from public.payment_reviews r join public.payments p on p.id=r.payment_id
      join public.workspace_members m on m.workspace_id=r.workspace_id and m.user_id=r.submitted_by
      join auth.users u on u.id=m.user_id and u.email_confirmed_at is not null
      left join private.telegram_destinations d on d.workspace_id=r.workspace_id where r.id=entity);
  end if;
  return private.notification_details(kind,entity);
end
$$;
