begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(8);

insert into auth.users(id,email) values ('39200000-0000-4000-8000-000000000001','single-offer-manager@example.invalid');
insert into public.users(id,name,role) values ('39200000-0000-4000-8000-000000000001','TEST offer manager','manager');
insert into private.onboarding_terms(version,body,published_at)
values('test-single-offer','TEST contract','infinity');
insert into private.privacy_policies(version,body,published_at)
values('test-single-privacy','TEST privacy','infinity');

set local role service_role;
select is((start_offer()->>'price')::integer,5000,'The public intake reads the Start price');
select throws_ok($$select register_start_offer('39200000-0000-4000-8000-000000000002','TEST offer',
  '+37499123456','single-offer-customer@example.invalid','{}','{"industry":"beauty"}',null,'test-single-offer',true,'test-single-privacy')$$,
  'PT423',null,'Registration requires a business address');
select throws_ok($$select register_start_offer('39200000-0000-4000-8000-000000000002','TEST offer',
  '+37499123456','single-offer-customer@example.invalid','{}','{"plan":"Պրո","industry":"beauty","address":"TEST address"}',null,'test-single-offer',false,'test-single-privacy')$$,
  '22023',null,'The registration requires contract acceptance');
select register_start_offer('39200000-0000-4000-8000-000000000002','TEST offer',
  '+37499123456','single-offer-customer@example.invalid','{"utm_source":"test"}','{"plan":"Պրո","industry":"beauty","address":"TEST address"}',null,
  'test-single-offer',true,'test-single-privacy') as ticket \gset
select is(register_start_offer('39200000-0000-4000-8000-000000000002','TEST offer',
  '+37499123456','single-offer-customer@example.invalid','{}','{}',null,'test-single-offer',true,'test-single-privacy'),
  :'ticket'::uuid,'Retry returns the existing confirmation ticket');
select is(onboarding_confirmation(:'ticket')->>'name','TEST offer','Confirmation shows the registered business');
reset role;
select ok(not exists(select 1 from private.onboardings o
  join payments p on p.subscription_id=o.subscription_id where o.token=:'ticket'),'Signup creates no invoice');
select is((select p.code from private.onboardings o join subscriptions s on s.id=o.subscription_id
  join plans p on p.id=s.plan_id where o.token=:'ticket'),'start','A supplied Pro hint cannot select another plan');
select is((select count(*)::int from leads where email='single-offer-customer@example.invalid'),
  1,'The rejected submission and successful retry create no extra leads');
select * from finish();
rollback;
