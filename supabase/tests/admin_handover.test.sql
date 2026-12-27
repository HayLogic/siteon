begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(20);

insert into auth.users(id,email) values('44000000-0000-4000-8000-000000000001','handover-manager@example.invalid');
insert into public.users(id,name,role) values('44000000-0000-4000-8000-000000000001','TEST handover manager','manager');
insert into public.workspaces(id,name,manager_id,is_test) values
 ('44000000-0000-4000-8000-000000000002','TEST handover','44000000-0000-4000-8000-000000000001',true),
 ('44000000-0000-4000-8000-000000000003','TEST backdated','44000000-0000-4000-8000-000000000001',true);
insert into public.leads(workspace_id,name,source,email,intake)
values('44000000-0000-4000-8000-000000000002','TEST signup','form','handover-owner@example.invalid','{"contact_name":"TEST contact"}')
returning id as lead_id \gset

set local role authenticated;
set local request.jwt.claims='{"sub":"44000000-0000-4000-8000-000000000001","aal":"aal2"}';
select create_client_site('44000000-0000-4000-8000-000000000002',id,'TEST first site','test-handover-first') as site_id
from templates where industry='beauty' \gset
select throws_ok($$select create_client_site('44000000-0000-4000-8000-000000000002',
  (select id from templates where industry='beauty'),'Duplicate','test-handover-second')$$,'PT409',null,'Additional sites require explicit confirmation');
select create_client_site('44000000-0000-4000-8000-000000000002',id,'Confirmed','test-handover-second',true) as extra_id
from templates where industry='beauty' \gset
select lives_ok(format('select archive_draft_site(%L)', :'extra_id'),'Manager can archive an unpublished draft');
select is((select status::text from sites where id=:'extra_id'),'archived','The archived site is retained');
select ok(exists(select 1 from audit_log where entity_id=:'extra_id' and entity='sites'
  and actor_id='44000000-0000-4000-8000-000000000001' and before->>'status'='draft' and after->>'status'='archived'),
  'Archiving preserves the actor and before/after state');
select throws_ok(format('select confirm_client_handover(%L,(now() at time zone %L)::date)',
  '44000000-0000-4000-8000-000000000002','Asia/Yerevan'),'PT409',null,'An unpublished client cannot start billing');

select create_client_site('44000000-0000-4000-8000-000000000003',id,'TEST backdated site','test-handover-backdated') as backdated_site
from templates where industry='beauty' \gset

reset role;
insert into public.subscriptions(workspace_id,site_id,plan_id,price_amd)
select '44000000-0000-4000-8000-000000000002',:'site_id',id,price_amd from plans where code='start'
returning id as sub_id \gset
insert into private.onboardings(lead_id,workspace_id,site_id,subscription_id,accepted_at,approved_at)
values(:'lead_id','44000000-0000-4000-8000-000000000002',:'site_id',:'sub_id',now(),now());
update pages set blocks='[]' where site_id in (:'site_id',:'backdated_site');
set local role authenticated;
select publish_client_site(:'site_id') \g /dev/null
select publish_client_site(:'backdated_site') \g /dev/null
reset role;
update sites set first_published_at=now()-interval '7 days' where id=:'site_id';
set local role authenticated;
select publish_client_site(:'site_id') \g /dev/null
reset role;
select run_siteon_billing() \g /dev/null
select run_siteon_billing() \g /dev/null
select is((select count(*)::int from tasks where workspace_id='44000000-0000-4000-8000-000000000002'
  and kind='confirm_handover' and manager_id='44000000-0000-4000-8000-000000000001'),1,
  'Seven days after first publication the manager gets one task, even after republishing and two runs');

set local role authenticated;
select is((select status from subscriptions where id=:'sub_id'),'pending','Technical publication leaves the subscription pending');
select is((select count(*)::int from payments where subscription_id=:'sub_id'),0,'Publication and billing runs create no invoices before handover');
select is((onboarding_progress('44000000-0000-4000-8000-000000000002')->>'stage')::int,3,'The onboarding stage waits for handover');
select is(team_client_details('44000000-0000-4000-8000-000000000002')->>'contact','TEST contact','Team sees the registered contact');
select throws_ok(format('select archive_draft_site(%L)', :'site_id'),'PT409',null,'Published sites cannot be archived');
select throws_ok(format('select confirm_client_handover(%L,(now() at time zone %L)::date-31)',
  '44000000-0000-4000-8000-000000000002','Asia/Yerevan'),'22023',null,'Dates over 30 days old are rejected');
select confirm_client_handover('44000000-0000-4000-8000-000000000002',(now() at time zone 'Asia/Yerevan')::date);
select is((onboarding_progress('44000000-0000-4000-8000-000000000002')->>'stage')::int,4,'Confirmed handover sets the published onboarding stage');
select is((select next_charge_at from subscriptions where id=:'sub_id'),
  ((now() at time zone 'Asia/Yerevan')::date+interval '1 month')::date,'The first invoice is scheduled one month after handover');
select is((select count(*)::int from payments where subscription_id=:'sub_id'),0,'Handover does not issue an invoice immediately');
select throws_ok(format('select confirm_client_handover(%L,(now() at time zone %L)::date)',
  '44000000-0000-4000-8000-000000000002','Asia/Yerevan'),'PT409',null,'A second confirmation is rejected');
select confirm_client_handover('44000000-0000-4000-8000-000000000003',(now() at time zone 'Asia/Yerevan')::date-7);
select ok(exists(select 1 from subscriptions where workspace_id='44000000-0000-4000-8000-000000000003'
  and contract_start=(now() at time zone 'Asia/Yerevan')::date-7 and price_amd=5000 and postpaid),
  'A backdated handover creates a Start subscription from the chosen date');
set local request.jwt.claims='{"sub":"44000000-0000-4000-8000-000000000001","aal":"aal1"}';
select throws_ok($$select team_client_details('44000000-0000-4000-8000-000000000002')$$,'42501',null,'Client details require verified team access');

reset role;
insert into payments(workspace_id,subscription_id,amount,due_at,status,provider,provider_ref,paid_at)
values('44000000-0000-4000-8000-000000000002',:'sub_id',5000,current_date,'paid','bank_transfer','TEST payment',now());
set local request.jwt.claims='{"sub":"44000000-0000-4000-8000-000000000001","aal":"aal2"}';
select is((onboarding_progress('44000000-0000-4000-8000-000000000002')->>'stage')::int,4,
  'Payment leaves the completed onboarding timeline at its fifth stage');
delete from audit_log where workspace_id='44000000-0000-4000-8000-000000000002' and action='confirm_handover';
select is((onboarding_progress('44000000-0000-4000-8000-000000000002')->>'stage')::int,3,
  'A paid and published client without an explicit handover stays at site ready');
select * from finish();
rollback;
