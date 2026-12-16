begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(7);
insert into auth.users(id,email) values
 ('39100000-0000-4000-8000-000000000001','cabinet-billing-a@example.invalid'),
 ('39100000-0000-4000-8000-000000000002','cabinet-billing-b@example.invalid');
insert into public.users(id,name,role) values
 ('39100000-0000-4000-8000-000000000001','TEST billing A','owner'),
 ('39100000-0000-4000-8000-000000000002','TEST billing B','owner');
insert into workspace_members values
 ('10000000-0000-4000-8000-000000000001','39100000-0000-4000-8000-000000000001','owner'),
 ('10000000-0000-4000-8000-000000000002','39100000-0000-4000-8000-000000000002','owner');
insert into subscriptions(id,workspace_id,plan_id,status,price_amd,next_charge_at)
select '39100000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001',id,'active',price_amd,current_date+10
from plans where code='start';

set local role authenticated;
set local request.jwt.claims='{"sub":"39100000-0000-4000-8000-000000000002","aal":"aal1"}';
select throws_ok($$select cabinet_schedule_plan('39100000-0000-4000-8000-000000000003',(select id from plans where code='pro'))$$,
 '42501',null,'Other owner cannot request a plan change');
set local request.jwt.claims='{"sub":"39100000-0000-4000-8000-000000000001","aal":"aal1"}';
select is(cabinet_multi_plans(),false,'Cabinet plan changes are disabled by default');
select throws_ok($$select cabinet_schedule_plan('39100000-0000-4000-8000-000000000003',(select id from plans where code='pro'))$$,
 '42501',null,'A direct request cannot bypass the disabled feature');
reset role;
update private.cabinet_features set enabled=true where name='multi_plans';
set local role authenticated;
select is(cabinet_schedule_plan('39100000-0000-4000-8000-000000000003',(select id from plans where code='pro')),
 current_date+10,'New plan starts at next charge');
select is((select p.code from subscriptions s join plans p on p.id=s.plan_id where s.id='39100000-0000-4000-8000-000000000003'),
 'start','Existing plan remains active');
select cabinet_schedule_plan('39100000-0000-4000-8000-000000000003',(select id from plans where code='pro'));
reset role;
select is((select count(*)::int from tasks where kind='cabinet_billing' and author_id='39100000-0000-4000-8000-000000000001'),
 1,'Repeated plan request creates only one admin task');
select is((select count(*)::int from audit_log where entity='subscriptions' and entity_id='39100000-0000-4000-8000-000000000003'
 and actor_id='39100000-0000-4000-8000-000000000001'),1,'Plan request is audited once');
select * from finish();
rollback;
