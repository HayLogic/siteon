begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(6);

insert into auth.users(id,email) values
 ('37000000-0000-4000-8000-000000000001','cabinet-test-a@example.invalid'),
 ('37000000-0000-4000-8000-000000000002','cabinet-test-b@example.invalid');
insert into public.users(id,name,role) values
 ('37000000-0000-4000-8000-000000000001','TEST cabinet A','owner'),
 ('37000000-0000-4000-8000-000000000002','TEST cabinet B','owner');
insert into workspace_members values
 ('10000000-0000-4000-8000-000000000001','37000000-0000-4000-8000-000000000001','owner'),
 ('10000000-0000-4000-8000-000000000002','37000000-0000-4000-8000-000000000002','owner');
insert into leads(workspace_id,name,source) values
 ('10000000-0000-4000-8000-000000000001','TEST cabinet lead A','manual'),
 ('10000000-0000-4000-8000-000000000002','TEST cabinet lead B','manual');
set local role authenticated;
set local request.jwt.claims='{"sub":"37000000-0000-4000-8000-000000000001","aal":"aal1"}';
select is((select name from leads where name like 'TEST cabinet lead %'),'TEST cabinet lead A','Owner A sees only its own fixture lead');
select lives_ok($$select cabinet_month('10000000-0000-4000-8000-000000000001')$$,'Owner A can open its metrics');
select throws_ok($$select cabinet_month('10000000-0000-4000-8000-000000000002')$$,'42501',null,'Owner A cannot read workspace B metrics');
set local request.jwt.claims='{"sub":"37000000-0000-4000-8000-000000000002","aal":"aal1"}';
select is((select name from leads where name like 'TEST cabinet lead %'),'TEST cabinet lead B','Owner B sees only its own fixture lead');
select lives_ok($$select cabinet_month('10000000-0000-4000-8000-000000000002')$$,'Owner B can open its metrics');
select throws_ok($$select cabinet_month('10000000-0000-4000-8000-000000000001')$$,'42501',null,'Owner B cannot read workspace A metrics');
select * from finish();
rollback;
