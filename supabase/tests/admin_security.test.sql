begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(10);

insert into auth.users (id,email) values
  ('20000000-0000-4000-8000-000000000001','owner-test@example.invalid'),
  ('20000000-0000-4000-8000-000000000002','staff-test@example.invalid'),
  ('20000000-0000-4000-8000-000000000003','manager-test@example.invalid'),
  ('20000000-0000-4000-8000-000000000004','admin-test@example.invalid');
insert into public.users (id,name,role) values
  ('20000000-0000-4000-8000-000000000001','TEST owner','owner'),
  ('20000000-0000-4000-8000-000000000002','TEST staff','staff'),
  ('20000000-0000-4000-8000-000000000003','TEST manager','manager'),
  ('20000000-0000-4000-8000-000000000004','TEST admin','superadmin');
insert into public.workspace_members values
  ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','owner'),
  ('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','staff');
insert into public.leads (workspace_id,name,source) values
  ('10000000-0000-4000-8000-000000000001','TEST A','manual'),
  ('10000000-0000-4000-8000-000000000002','TEST B','manual');

set local role authenticated;
set local request.jwt.claims = '{"sub":"20000000-0000-4000-8000-000000000001","aal":"aal1"}';
select is((select count(*)::integer from workspaces),1,'Owner sees one workspace');
select is((select name from leads where name in ('TEST A','TEST B')),'TEST A','Owner sees only their leads');
select is((select count(*)::integer from audit_log),0,'Owner cannot read the admin audit');
select throws_ok('update public.users set role = ''superadmin''','42501',null,'Owner cannot promote their account');

set local request.jwt.claims = '{"sub":"20000000-0000-4000-8000-000000000002","aal":"aal1"}';
select is((select name from leads where name in ('TEST A','TEST B')),'TEST B','Staff sees only their leads');

set local request.jwt.claims = '{"sub":"20000000-0000-4000-8000-000000000003","aal":"aal1"}';
select is((select count(*)::integer from workspaces),0,'Manager needs MFA to see all workspaces');
set local request.jwt.claims = '{"sub":"20000000-0000-4000-8000-000000000003","aal":"aal2"}';
select is((select count(*)::integer from workspaces),3,'Verified manager can see all workspaces');

set local request.jwt.claims = '{"sub":"20000000-0000-4000-8000-000000000004","aal":"aal2"}';
select is((select count(*)::integer from leads where name in ('TEST A','TEST B')),2,'Verified superadmin can see all leads');
select throws_ok('delete from public.audit_log','42501',null,'Superadmin cannot erase audit history');
reset role;
update public.workspaces set status = 'active' where id = '10000000-0000-4000-8000-000000000001';
select ok(exists(select 1 from public.audit_log where actor_id = '20000000-0000-4000-8000-000000000004'
  and entity = 'workspaces' and action = 'update' and before->>'status' = 'building' and after->>'status' = 'active'),
  'Audit preserves actor and before/after state');

select * from finish();
rollback;
