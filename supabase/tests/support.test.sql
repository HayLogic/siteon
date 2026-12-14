begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(9);

insert into auth.users (id,email) values
  ('25000000-0000-4000-8000-000000000001','support-admin@example.invalid'),
  ('25000000-0000-4000-8000-000000000002','support-manager@example.invalid'),
  ('25000000-0000-4000-8000-000000000003','support-owner@example.invalid');
insert into public.users (id,name,role) values
  ('25000000-0000-4000-8000-000000000001','TEST admin','superadmin'),
  ('25000000-0000-4000-8000-000000000002','TEST manager','manager'),
  ('25000000-0000-4000-8000-000000000003','TEST owner','owner');
insert into public.workspace_members values
  ('10000000-0000-4000-8000-000000000001','25000000-0000-4000-8000-000000000003','owner'),
  ('10000000-0000-4000-8000-000000000002','25000000-0000-4000-8000-000000000003','owner');

set local role authenticated;
set local request.jwt.claims = '{"sub":"25000000-0000-4000-8000-000000000002","aal":"aal2","session_id":"25000000-0000-4000-8000-000000000004"}';
select throws_ok(
  $$select start_support_session('10000000-0000-4000-8000-000000000001','25000000-0000-4000-8000-000000000003')$$,
  '42501',null,'Managers cannot impersonate customers');

set local request.jwt.claims = '{"sub":"25000000-0000-4000-8000-000000000001","aal":"aal2","session_id":"25000000-0000-4000-8000-000000000005"}';
select start_support_session('10000000-0000-4000-8000-000000000001','25000000-0000-4000-8000-000000000003');
select is(current_support_session()->>'target_name','TEST owner','Support identifies the selected account');
select is((select count(*)::int from workspaces),1,'Support sees only the selected workspace even if target belongs to others');
select is((select count(*)::int from audit_log),0,'Support cannot access the administration audit');
select throws_ok($$select add_client_note('10000000-0000-4000-8000-000000000001','bad')$$,'42501',null,'Support cannot perform admin mutations');
set local request.jwt.claims = '{"sub":"25000000-0000-4000-8000-000000000001","aal":"aal2","session_id":"25000000-0000-4000-8000-000000000006"}';
select ok(current_support_session() is null,'Another login does not inherit support scope');
set local request.jwt.claims = '{"sub":"25000000-0000-4000-8000-000000000001","aal":"aal2","session_id":"25000000-0000-4000-8000-000000000005"}';
select end_support_session();
select ok(current_support_session() is null,'Ending returns to the team session');
select is((select count(*)::int from audit_log where entity='support_sessions'
  and actor_id='25000000-0000-4000-8000-000000000001' and action in ('support_started','support_ended')),2,
  'Both transitions are audited under the real actor');
select is((select count(*)::int from workspaces),3,'Ending restores team access');

select * from finish();
rollback;
