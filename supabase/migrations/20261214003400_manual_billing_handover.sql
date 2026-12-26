drop trigger start_postpaid_subscription on public.sites;
drop function private.start_postpaid_subscription();

alter table public.sites add column first_published_at timestamptz;
update public.sites s set first_published_at=least(s.published_at,
  (select min(v.created_at) from public.site_versions v where v.site_id=s.id),
  (select min((a.after->>'published_at')::timestamptz) from public.audit_log a
    where a.workspace_id=s.workspace_id and a.entity='sites' and a.entity_id=s.id::text))
where s.published_at is not null;

create function private.remember_first_publication() returns trigger
language plpgsql set search_path='' as $$
begin
  new.first_published_at:=coalesce(old.first_published_at,old.published_at,new.published_at);
  return new;
end
$$;
create trigger remember_first_publication before update of published_at on public.sites
  for each row execute function private.remember_first_publication();

alter table public.tasks drop constraint tasks_kind_check;
alter table public.tasks add constraint tasks_kind_check check(kind in (
  'reminder','build_site','cabinet_publish','cabinet_billing','payment_review','confirm_handover'
));
create unique index one_handover_task_per_client on public.tasks(workspace_id) where kind='confirm_handover';

create function private.handover_candidate(client uuid) returns public.sites
language sql stable set search_path='' as $$
  select s from public.sites s
  join public.workspaces w on w.id=s.workspace_id and not w.is_internal and w.status<>'ended'
  left join private.onboardings o on o.workspace_id=w.id
  where s.workspace_id=client and s.published_at is not null and s.status in ('live','suspended')
    and not exists (
      select 1 from public.subscriptions sub where sub.workspace_id=client
        and (sub.contract_start is not null or sub.status in ('active','unpaid','suspended'))
    )
    and not exists(select 1 from public.payments p where p.workspace_id=client and p.status='paid')
  order by (o.site_id=s.id) desc nulls last,coalesce(s.first_published_at,s.published_at),s.id
  limit 1
$$;
revoke execute on function private.handover_candidate(uuid) from public,anon,authenticated;

create function public.team_can_start_billing(client uuid) returns boolean
language plpgsql stable security definer set search_path='' as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  return (private.handover_candidate(client)).id is not null;
end
$$;

create function public.confirm_client_handover(client uuid, handover_date date) returns void
language plpgsql security definer set search_path='' as $$
declare
  today date:=(now() at time zone 'Asia/Yerevan')::date;
  anchor integer:=extract(day from handover_date)::integer;
  target public.sites%rowtype;
  sub uuid;
  offer public.plans%rowtype;
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  if handover_date is null or handover_date not between today-30 and today then
    raise exception 'Handover date outside allowed range' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('siteon:billing',0));
  perform 1 from public.workspaces where id=client for update;
  target:=private.handover_candidate(client);
  if target.id is null then raise exception 'Handover unavailable' using errcode='PT409'; end if;
  select * into strict offer from public.plans where code='start';
  select s.id into sub
  from public.subscriptions s
  left join private.onboardings o on o.subscription_id=s.id
  where s.workspace_id=client and s.status='pending' and (s.site_id=target.id or s.site_id is null)
  order by (o.workspace_id=client) desc nulls last,(s.site_id=target.id) desc nulls last,s.created_at desc,s.id
  limit 1 for update of s;
  if sub is null then
    insert into public.subscriptions(workspace_id,site_id,plan_id,price_amd)
    values(client,target.id,offer.id,offer.price_amd) returning id into sub;
  end if;
  update public.subscriptions set site_id=target.id,plan_id=offer.id,price_amd=offer.price_amd,
    postpaid=true,status='active',billing_cycle='monthly',pending_plan_id=null,pending_plan_at=null,
    contract_start=handover_date,contract_end=private.billing_anchor(handover_date,anchor,12),
    billing_anchor_day=anchor,next_charge_at=private.billing_anchor(handover_date,anchor,1)
  where id=sub;
  update public.workspaces set status='active' where id=client and status in ('new','building');
  update public.tasks set done=true where workspace_id=client and kind='confirm_handover' and not done;
  insert into public.audit_log(workspace_id,actor_id,action,entity,entity_id,after)
  values(client,auth.uid(),'confirm_handover','subscriptions',sub::text,
    jsonb_build_object('site_id',target.id,'handover_date',handover_date));
end
$$;
revoke execute on function public.team_can_start_billing(uuid),public.confirm_client_handover(uuid,date) from public,anon;
grant execute on function public.team_can_start_billing(uuid),public.confirm_client_handover(uuid,date) to authenticated;

create or replace function public.onboarding_progress(client uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare o private.onboardings%rowtype; tenant public.sites%rowtype; stage integer; started boolean;
begin
  if not private.is_team() and private.cabinet_role(client) is distinct from 'owner' then raise insufficient_privilege; end if;
  select * into o from private.onboardings where workspace_id=client;
  if not found then return null; end if;
  select * into tenant from public.sites where id=o.site_id;
  select exists(select 1 from public.subscriptions where workspace_id=client and contract_start is not null) into started;
  stage:=case
    when exists(select 1 from public.payments where subscription_id=o.subscription_id and status='paid') then 5
    when started then 4
    when tenant.published_at is not null or
      (o.review_draft is not null and o.review_draft=private.onboarding_draft(o.site_id)) then 3
    when o.data_ready_at is not null then 2
    when exists(select 1 from public.workspace_members m join auth.users u on u.id=m.user_id
      where m.workspace_id=client and m.role='owner' and u.email_confirmed_at is not null) then 1
    else 0 end;
  return jsonb_build_object('stage',stage,'site',o.site_id,'published',tenant.published_at is not null);
end
$$;

create function private.queue_handover_tasks(as_of date) returns integer
language plpgsql security definer set search_path='' as $$
declare inserted integer;
begin
  insert into public.tasks(workspace_id,site_id,kind,text,manager_id,due_at)
  select w.id,s.id,'confirm_handover','Հաստատել հանձնումը',w.manager_id,
    ((coalesce(s.first_published_at,s.published_at) at time zone 'Asia/Yerevan')::date+7)::timestamp at time zone 'Asia/Yerevan'
  from public.workspaces w cross join lateral private.handover_candidate(w.id) s
  where w.manager_id is not null
    and (coalesce(s.first_published_at,s.published_at) at time zone 'Asia/Yerevan')::date<=as_of-7
  on conflict (workspace_id) where kind='confirm_handover' do nothing;
  get diagnostics inserted=row_count;
  return inserted;
end
$$;
revoke execute on function private.queue_handover_tasks(date) from public,anon,authenticated;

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
  return jsonb_build_object('invoices_created',created_invoices,'reminders_queued',queued_reminders,
    'handover_tasks_created',private.queue_handover_tasks(as_of));
end;
$$;

