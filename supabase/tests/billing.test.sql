begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(14);

insert into auth.users (id,email) values
  ('24000000-0000-4000-8000-000000000001','manager-billing@example.invalid');
insert into public.users (id,name,role) values
  ('24000000-0000-4000-8000-000000000001','TEST manager','manager');
insert into workspaces (id,name,status,is_test) values
  ('24000000-0000-4000-8000-000000000002','TEST billing account','active',true);
insert into sites (id,workspace_id,name,subdomain,template_id,status,published_at)
select '24000000-0000-4000-8000-000000000003','24000000-0000-4000-8000-000000000002','TEST site','test-billing-fixture',id,'live',now()
from templates where industry='beauty';
insert into subscriptions (id,workspace_id,site_id,plan_id,status,price_amd,next_charge_at,pending_plan_id,pending_plan_at)
select '24000000-0000-4000-8000-000000000004','24000000-0000-4000-8000-000000000002','24000000-0000-4000-8000-000000000003',
  id,'active',price_amd,current_date-14,(select id from plans where code='business'),current_date-14
from plans where code='start';

set local role authenticated;
set local request.jwt.claims = '{"sub":"24000000-0000-4000-8000-000000000001","aal":"aal2"}';
select throws_ok($$select run_siteon_billing()$$,'42501',null,'Team users cannot invoke arbitrary cron runs');
reset role;
set local request.jwt.claims = '{}';

select run_siteon_billing(current_date-14) \g /dev/null
select run_siteon_billing(current_date-14) \g /dev/null
select id as invoice from payments where subscription_id='24000000-0000-4000-8000-000000000004' \gset
select is((select count(*)::int from payments where subscription_id='24000000-0000-4000-8000-000000000004'),1,
  'Creating the same billing cycle twice yields one invoice');
select is((select amount from payments where id=:'invoice'),10000,'Plan change applies at the charge date');

select run_siteon_billing(current_date-13) \g /dev/null
select is((select status::text from workspaces where id='24000000-0000-4000-8000-000000000002'),'unpaid','Client is unpaid after one day');
select run_siteon_billing(current_date-11) \g /dev/null
select run_siteon_billing(current_date-7) \g /dev/null
select run_siteon_billing(current_date-7) \g /dev/null
select is((select array_agg(day_offset order by day_offset) from billing_reminders where payment_id=:'invoice'),array[1,3,7],
  'Reminder queue records days 1, 3 and 7 once');
select is((select status::text from sites where id='24000000-0000-4000-8000-000000000003'),'live','Site stays live before day 14');
select run_siteon_billing(current_date) \g /dev/null
select is((select status::text from sites where id='24000000-0000-4000-8000-000000000003'),'suspended','Site is suspended on day 14');
select is((select retain_until from sites where id='24000000-0000-4000-8000-000000000003'),current_date+90,'Suspension keeps at least 90 days of retention');

set local role authenticated;
set local request.jwt.claims = '{"sub":"24000000-0000-4000-8000-000000000001","aal":"aal2"}';
select mark_invoice_paid(:'invoice','idram','TEST-REF');
select mark_invoice_paid(:'invoice','idram','TEST-REF');
select is((select status from payments where id=:'invoice'),'paid','Manual reconciliation is repeatable');
select is((select status::text from sites where id='24000000-0000-4000-8000-000000000003'),'live','Paying clears a billing suspension');
select is((select count(*)::int from billing_reminders where payment_id=:'invoice' and status='queued'),0,'Payment cancels queued reminders');
select is((select count(*)::int from audit_log where entity='payments' and entity_id=:'invoice'
  and actor_id='24000000-0000-4000-8000-000000000001'),1,'Manual payment is audited once');

reset role;
set local request.jwt.claims = '{}';
update subscriptions set next_charge_at='2030-01-31',billing_anchor_day=null
where id='24000000-0000-4000-8000-000000000004';
select run_siteon_billing('2030-02-28') \g /dev/null
select is((select next_charge_at from subscriptions where id='24000000-0000-4000-8000-000000000004'),'2030-03-31'::date,
  'Short months do not shift the billing anchor');
set local role authenticated;
set local request.jwt.claims = '{"sub":"24000000-0000-4000-8000-000000000001","aal":"aal2"}';
select ok((get_admin_metrics(true)->>'new')::int > (get_admin_metrics(false)->>'new')::int,
  'Dashboard can include or exclude marked test clients');

select * from finish();
rollback;
