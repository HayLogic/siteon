begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(6);

insert into auth.users (id,email) values
  ('21000000-0000-4000-8000-000000000001','manager-clients@example.invalid'),
  ('21000000-0000-4000-8000-000000000002','owner-clients@example.invalid');
insert into public.users (id,name,role) values
  ('21000000-0000-4000-8000-000000000001','TEST manager','manager'),
  ('21000000-0000-4000-8000-000000000002','TEST owner','owner');

set local role authenticated;
set local request.jwt.claims = '{"sub":"21000000-0000-4000-8000-000000000002","aal":"aal2"}';
select throws_ok(
  $$select update_workspace('10000000-0000-4000-8000-000000000001','active',null)$$,
  '42501',null,'Client role cannot invoke admin updates');

set local request.jwt.claims = '{"sub":"21000000-0000-4000-8000-000000000001","aal":"aal2"}';
select lives_ok(
  $$select update_workspace('10000000-0000-4000-8000-000000000001','active','21000000-0000-4000-8000-000000000001')$$,
  'Verified manager can assign manager and update status');
select throws_ok(
  $$select update_workspace('10000000-0000-4000-8000-000000000001','active','21000000-0000-4000-8000-000000000002')$$,
  '22023',null,'Customer cannot be assigned as a manager');
select schedule_plan(s.workspace_id,s.id,p.id)
from subscriptions s cross join plans p
where s.workspace_id = '10000000-0000-4000-8000-000000000002' and s.site_id is null and p.code = 'pro';
select ok(exists(
  select 1 from subscriptions s join plans current on current.id = s.plan_id
  join plans pending on pending.id = s.pending_plan_id
  where s.workspace_id = '10000000-0000-4000-8000-000000000002' and s.site_id is null
    and current.code = 'business' and pending.code = 'pro' and s.pending_plan_at = s.next_charge_at
), 'Plan is scheduled without modifying the current plan');
select add_client_note('10000000-0000-4000-8000-000000000001','TEST note');
select is((select count(*)::int from notes where text = 'TEST note'),1,'Verified manager can leave a business note');
select is((select count(*)::int from audit_log
  where actor_id = '21000000-0000-4000-8000-000000000001' and entity in ('workspaces','subscriptions','notes')),3,
  'Each client action writes an attributed audit event');

select * from finish();
rollback;
