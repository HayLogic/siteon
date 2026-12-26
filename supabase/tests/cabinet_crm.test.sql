begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(12);

insert into auth.users(id,email) values
 ('39000000-0000-4000-8000-000000000001','cabinet-crm-a@example.invalid'),
 ('39000000-0000-4000-8000-000000000002','cabinet-crm-b@example.invalid'),
 ('39000000-0000-4000-8000-000000000003','cabinet-crm-staff@example.invalid');
update auth.users set email_confirmed_at=now() where id='39000000-0000-4000-8000-000000000003';
insert into public.users(id,name,role) values
 ('39000000-0000-4000-8000-000000000001','TEST CRM A','owner'),
 ('39000000-0000-4000-8000-000000000002','TEST CRM B','owner');
insert into workspace_members values
 ('10000000-0000-4000-8000-000000000001','39000000-0000-4000-8000-000000000001','owner'),
 ('10000000-0000-4000-8000-000000000002','39000000-0000-4000-8000-000000000002','owner');
insert into subscriptions(workspace_id,plan_id,status,price_amd)
select '10000000-0000-4000-8000-000000000001',id,'active',price_amd from plans where code='start';
insert into subscriptions(workspace_id,plan_id,status,price_amd)
select '10000000-0000-4000-8000-000000000002',id,'active',price_amd from plans where code='business';

-- Exercise the locked controls with a restricted test plan.
update plans set limits=limits||'{"crm_tags":false,"crm_users":1}' where code='start';

set local role authenticated;
set local request.jwt.claims='{"sub":"39000000-0000-4000-8000-000000000001","aal":"aal1"}';
select cabinet_lead_action('10000000-0000-4000-8000-000000000001',null,'add','{"name":"TEST CRM A lead","phone":"+37499910001","source":"call"}');
select id as lead_a from leads where name='TEST CRM A lead' \gset
select is((select source from leads where id=:'lead_a'),'call','Manual lead preserves source');
select throws_ok(format('select cabinet_lead_action(%L,%L,%L,%L)',
  '10000000-0000-4000-8000-000000000001',:'lead_a','tags','{"text":"locked"}'),'42501',null,'A plan with tags disabled cannot tag leads');
select throws_ok($$select cabinet_invite_staff('10000000-0000-4000-8000-000000000001','cabinet-crm-staff@example.invalid')$$,
  'PT429',null,'The team seat limit includes the owner');

set local request.jwt.claims='{"sub":"39000000-0000-4000-8000-000000000002","aal":"aal1"}';
select is((select count(*)::int from leads where id=:'lead_a'),0,'Owner B cannot read owner A lead');
select throws_ok(format('select cabinet_lead_history(%L,%L)','10000000-0000-4000-8000-000000000002',:'lead_a'),
  '42501',null,'Owner B cannot read other lead history');
select cabinet_lead_action('10000000-0000-4000-8000-000000000002',null,'add','{"name":"TEST CRM B lead","phone":"+37499910002","source":"walk_in"}');
select id as lead_b from leads where name='TEST CRM B lead' \gset
select cabinet_lead_action('10000000-0000-4000-8000-000000000002',:'lead_b','tags','{"text":"important"}');
select is((select tags from leads where id=:'lead_b'),array['important'],'Business can tag leads');
select cabinet_merge_contacts('10000000-0000-4000-8000-000000000002','+374 99910002');
select is((select count(*)::int from contacts where phone='+37499910002'),1,'Matching leads can be merged into a contact');
select cabinet_invite_staff('10000000-0000-4000-8000-000000000002','cabinet-crm-staff@example.invalid')->>'invite' as invite \gset
select ok(:'invite' is not null,'Business can reserve an invitation');
select throws_ok(format('select cabinet_accept_staff_invite(%L)',:'invite'),'42501',null,'Only the invited account can accept');
set local request.jwt.claims='{"sub":"39000000-0000-4000-8000-000000000003","aal":"aal1"}';
select is((select count(*)::int from leads where name like 'TEST CRM % lead'),0,'Existing account gets no workspace access before acceptance');
select is(cabinet_accept_staff_invite(:'invite'),'10000000-0000-4000-8000-000000000002'::uuid,'Recipient accepts the invite');
select is((select name from leads where name like 'TEST CRM % lead'),'TEST CRM B lead','Invited staff reads only their workspace');
select * from finish();
rollback;
