alter table public.subscriptions add column billing_anchor_day integer
  check (billing_anchor_day between 1 and 31);
alter table public.sites add column billing_suspended_at date,
  add column retain_until date;
alter table public.workspaces add column billing_previous_status public.workspace_status;

create table public.billing_reminders (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces,
  payment_id uuid not null references public.payments,
  day_offset integer not null check (day_offset in (1,3,7)),
  scheduled_for date not null,
  status text not null default 'queued' check (status in ('queued','cancelled')),
  created_at timestamptz not null default now(),
  unique (payment_id,day_offset)
);
create index billing_reminders_workspace_idx on public.billing_reminders (workspace_id);
create index payments_open_due_idx on public.payments (due_at,subscription_id) where status = 'pending';
alter table public.billing_reminders enable row level security;
revoke all on public.billing_reminders from anon, authenticated;
grant select on public.billing_reminders to authenticated;
create policy admin_reminders on public.billing_reminders for select to authenticated using ((select private.is_team()));
create trigger audit_changes after insert or update or delete on public.billing_reminders
  for each row execute function private.record_change();

create function private.sync_billing_standing(as_of date)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  with standing as (
    select s.id, case when min(p.due_at) <= as_of-14 then 'suspended'
      when min(p.due_at) < as_of then 'unpaid' else 'active' end as next_status
    from public.subscriptions s left join public.payments p on p.subscription_id=s.id and p.status='pending'
    where s.status in ('active','unpaid','suspended')
    group by s.id
  )
  update public.subscriptions s set status=q.next_status from standing q
  where s.id=q.id and s.status<>q.next_status;

  with holds as (
    select s.site_id,min(p.due_at)+14 as since
    from public.subscriptions s join public.payments p on p.subscription_id=s.id and p.status='pending'
    where s.status='suspended' and s.site_id is not null and p.due_at <= as_of-14
    group by s.site_id
  )
  update public.sites site set status='suspended',billing_suspended_at=h.since,retain_until=h.since+90
  from holds h where site.id=h.site_id and site.billing_suspended_at is null and site.status<>'suspended';

  update public.sites site set status=case when published_at is null then 'draft'::public.site_status else 'live'::public.site_status end,
    billing_suspended_at=null,retain_until=null
  where billing_suspended_at is not null and not exists (
    select 1 from public.subscriptions s where s.site_id=site.id and s.status='suspended'
  );

  with standing as (
    select workspace_id, case when bool_or(status='suspended') then 'suspended'::public.workspace_status
      when bool_or(status='unpaid') then 'unpaid'::public.workspace_status else null end as next_status
    from public.subscriptions where status in ('active','unpaid','suspended')
    group by workspace_id
  )
  update public.workspaces w
  set status=q.next_status,billing_previous_status=coalesce(w.billing_previous_status,w.status)
  from standing q where w.id=q.workspace_id and q.next_status is not null and not w.is_internal
    and (w.status='active' or w.billing_previous_status is not null) and w.status<>q.next_status;

  update public.workspaces w set status=w.billing_previous_status,billing_previous_status=null
  where w.billing_previous_status is not null and not exists (
    select 1 from public.subscriptions s where s.workspace_id=w.id and s.status in ('unpaid','suspended')
  );
end;
$$;

create function public.run_siteon_billing(as_of date default (now() at time zone 'Asia/Yerevan')::date)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  sub public.subscriptions%rowtype;
  due date; next_month date; following date; anchor_day integer;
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
    while due<=as_of and (sub.contract_end is null or due<sub.contract_end) loop
      if sub.pending_plan_at is not null and sub.pending_plan_at<=due then
        current_plan:=sub.pending_plan_id;
        select price_amd into strict current_price from public.plans where id=current_plan;
        sub.pending_plan_id:=null;
        sub.pending_plan_at:=null;
      end if;
      insert into public.payments (workspace_id,subscription_id,amount,due_at)
      values (sub.workspace_id,sub.id,current_price*case when sub.billing_cycle='annual' then 10 else 1 end,due)
      on conflict (subscription_id,due_at) do nothing;
      get diagnostics inserted=row_count;
      created_invoices:=created_invoices+inserted;
      next_month:=(date_trunc('month',due::timestamp)+case when sub.billing_cycle='annual' then interval '1 year' else interval '1 month' end)::date;
      following:=least(next_month+anchor_day-1,(next_month+interval '1 month - 1 day')::date);
      due:=following;
    end loop;
    update public.subscriptions set
      plan_id=current_plan,price_amd=current_price,billing_anchor_day=anchor_day,
      next_charge_at=case when sub.contract_end is null or due<sub.contract_end then due end,
      pending_plan_id=case when sub.contract_end is null or due<sub.contract_end then sub.pending_plan_id end,
      pending_plan_at=case when sub.contract_end is null or due<sub.contract_end then sub.pending_plan_at end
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
  perform private.sync_billing_standing(as_of);
  return jsonb_build_object('invoices_created',created_invoices,'reminders_queued',queued_reminders);
end;
$$;

create function public.mark_invoice_paid(invoice uuid, method text, reference text)
returns void language plpgsql security definer set search_path = ''
as $$
declare previous public.payments%rowtype;
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  if method is null or method not in ('bank_transfer','idram','telcell')
    or reference is null or length(btrim(reference)) not between 1 and 160 then
    raise exception 'Invalid payment reference or method' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('siteon:billing',0));
  select * into strict previous from public.payments where id=invoice for update;
  if previous.status='paid' and previous.provider=method and previous.provider_ref=btrim(reference) then return; end if;
  if previous.status<>'pending' then
    raise exception 'Invoice not payable' using errcode='22023';
  end if;
  update public.payments set status='paid',provider=method,provider_ref=btrim(reference),paid_at=now()
    where id=invoice;
  update public.billing_reminders set status='cancelled' where payment_id=invoice and status='queued';
  perform private.sync_billing_standing((now() at time zone 'Asia/Yerevan')::date);
end;
$$;

-- Manual overrides take priority over the previous billing-derived client state.
create or replace function public.update_workspace(client uuid, new_status public.workspace_status, manager uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  if manager is not null and not exists (
    select 1 from public.users where id=manager and role in ('manager','superadmin')
  ) then raise exception 'Invalid manager' using errcode='22023'; end if;
  update public.workspaces set manager_id=manager,status=new_status,
    ended_at=case when new_status='ended' then coalesce(ended_at,now()) end,
    billing_previous_status=case when status=new_status then billing_previous_status end
  where id=client and not is_internal;
  if not found then raise no_data_found; end if;
end;
$$;

create or replace function public.set_site_suspension(site uuid, suspended boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  if suspended is null then raise exception 'Status required' using errcode='22023'; end if;
  perform 1 from public.sites where id=site for update;
  if not suspended and exists (select 1 from public.subscriptions where site_id=site and status='suspended') then
    raise exception 'Outstanding billing hold' using errcode='22023';
  end if;
  update public.sites set status=case when suspended then 'suspended'::public.site_status
    when published_at is not null then 'live'::public.site_status else 'draft'::public.site_status end,
    billing_suspended_at=case when not suspended then null else billing_suspended_at end,
    retain_until=case when not suspended then null else retain_until end
  where id=site and (suspended or status='suspended');
end;
$$;

create function public.get_admin_metrics(include_test boolean default false)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare metrics jsonb;
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  with clients as (
    select * from public.workspaces where not is_internal and (include_test or not is_test)
  ), monthly as (
    select date_trunc('month', now() at time zone 'Asia/Yerevan') as start_at
  ), distribution as (
    select p.name,p.price_amd,count(*) as count
    from public.subscriptions s join clients c on c.id=s.workspace_id join public.plans p on p.id=s.plan_id
    where s.status in ('active','unpaid','suspended') and c.status<>'ended'
    group by p.id,p.name,p.price_amd
  )
  select jsonb_build_object(
    'mrr',coalesce((select round(sum(case when s.billing_cycle='annual' then s.price_amd*10.0/12 else s.price_amd end))
      from public.subscriptions s join clients c on c.id=s.workspace_id where s.status in ('active','unpaid') and c.status<>'ended'),0),
    'active',(select count(*) from clients where status='active'),
    'new',(select count(*) from clients,monthly where created_at at time zone 'Asia/Yerevan'>=start_at),
    'churned',(select count(*) from clients,monthly where status='ended' and ended_at at time zone 'Asia/Yerevan'>=start_at),
    'plans',coalesce((select jsonb_agg(to_jsonb(d) order by price_amd) from distribution d),'[]'::jsonb)
  ) into metrics;
  return metrics;
end;
$$;

revoke execute on function private.sync_billing_standing(date) from public, anon, authenticated;
revoke execute on function public.run_siteon_billing(date) from public, anon, authenticated;
grant execute on function public.run_siteon_billing(date) to service_role;
revoke execute on function public.mark_invoice_paid(uuid,text,text),public.get_admin_metrics(boolean) from public, anon;
grant execute on function public.mark_invoice_paid(uuid,text,text),public.get_admin_metrics(boolean) to authenticated;
