begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(9);

insert into auth.users (id,email) values
  ('23000000-0000-4000-8000-000000000001','manager-sales@example.invalid'),
  ('23000000-0000-4000-8000-000000000002','owner-sales@example.invalid');
insert into public.users (id,name,role) values
  ('23000000-0000-4000-8000-000000000001','TEST manager','manager'),
  ('23000000-0000-4000-8000-000000000002','TEST owner','owner');
insert into workspace_members values
  ('10000000-0000-4000-8000-000000000003','23000000-0000-4000-8000-000000000002','owner');

set local role anon;
select throws_ok(
  $$select submit_start_lead('Test form','+37499990000','','{}','{}',null)$$,
  '42501',null,'Anonymous clients cannot bypass intake verification');

set local role service_role;
select submit_start_lead('Test form','+37499990000','','{"utm_source":"test"}','{}','test') as lead_id \gset
select submit_start_lead('Test form repeat','+37499990000','','{}','{}','test') from generate_series(1,2) \g /dev/null
select throws_ok(
  $$select submit_start_lead('Test form repeat','+37499990000','','{}','{}','test')$$,
  'PT429',null,'Submission is rate limited per phone');

set local role authenticated;
set local request.jwt.claims = '{"sub":"23000000-0000-4000-8000-000000000002","aal":"aal2"}';
select is((select count(*)::int from leads where id = :'lead_id'),0,'Internal leads stay private even if a tenant membership exists');
set local request.jwt.claims = '{"sub":"23000000-0000-4000-8000-000000000001","aal":"aal2"}';
select is((select utm->>'utm_source' from leads where id = :'lead_id'),'test','Intake stores UTM parameters');
select is((select p."order" from leads l join pipeline_stages p on p.id=l.stage_id where l.id=:'lead_id'),1,'Intake starts in the New column');
select add_sales_lead('TEST manual','+37499990001','') as manual_id \gset
select is((select source from leads where id=:'manual_id'),'manual','Team can add manual leads');
select move_sales_lead(:'lead_id',(select id from pipeline_stages
  where workspace_id='10000000-0000-4000-8000-000000000003' and "order"=4));
select ok((select p.is_won from leads l join pipeline_stages p on p.id=l.stage_id where l.id=:'lead_id'),'Team can move a lead');
select add_build_task('10000000-0000-4000-8000-000000000001','TEST build',
  '23000000-0000-4000-8000-000000000001',now()-interval '1 hour') as task_id \gset
select update_work_item(:'task_id','build','done');
select ok((select done from tasks where id=:'task_id'),'Verified team can complete a build task');
select is((select count(*)::int from audit_log where actor_id='23000000-0000-4000-8000-000000000001'
  and ((entity='tasks' and entity_id=:'task_id') or (entity='leads' and entity_id=:'lead_id'))),3,
  'Build workflow and lead movement are audited');

select * from finish();
rollback;
