begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(9);
insert into auth.users(id,email) values ('38000000-0000-4000-8000-000000000001','cabinet-editor-test@example.invalid');
insert into public.users(id,name,role) values ('38000000-0000-4000-8000-000000000001','TEST editor','owner');
insert into workspace_members values ('10000000-0000-4000-8000-000000000001','38000000-0000-4000-8000-000000000001','owner');
insert into sites(id,workspace_id,name,subdomain,template_id)
select '38000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','TEST cabinet site','test-cabinet-editor',id from templates where industry='beauty';
insert into pages(id,workspace_id,site_id,title,slug,blocks) values
 ('38000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','38000000-0000-4000-8000-000000000002','TEST','',
  '[{"id":"hero","type":"hero","enabled":true,"content":{"title":"Old"}}]');
insert into subscriptions(workspace_id,site_id,plan_id,status,price_amd)
select '10000000-0000-4000-8000-000000000001','38000000-0000-4000-8000-000000000002',id,'active',price_amd from plans where code='start';
set local role authenticated;
set local request.jwt.claims='{"sub":"38000000-0000-4000-8000-000000000001","aal":"aal1"}';
select lives_ok($$select cabinet_save_block('38000000-0000-4000-8000-000000000002','38000000-0000-4000-8000-000000000003',0,'hero','{"title":"New"}')$$,'Owner saves draft fields');
select throws_ok($$select cabinet_save_block('38000000-0000-4000-8000-000000000002','38000000-0000-4000-8000-000000000003',1,'hero','{"enabled":false}')$$,'22023',null,'Owner cannot change block structure');
select matches(cabinet_reserve_photo('38000000-0000-4000-8000-000000000002',500),'^10000000-0000-4000-8000-000000000001/.*\.webp$','WebP reservation is tenant-scoped');
select throws_ok($$select save_editor_draft('38000000-0000-4000-8000-000000000002',
 '38000000-0000-4000-8000-000000000003',1,'[]',true)$$,'42501',null,'Owner cannot invoke the emergency JSON path');
select throws_ok($$select save_editor_draft('38000000-0000-4000-8000-000000000002',
 '38000000-0000-4000-8000-000000000003',1,'[]')$$,'42501',null,'Owner cannot remove blocks through the shared RPC');
select lives_ok($$select cabinet_publish('38000000-0000-4000-8000-000000000002')$$,'Owner can publish');
reset role;
select is((select count(*)::int from tasks where site_id='38000000-0000-4000-8000-000000000002' and kind='cabinet_publish'),1,'Publish creates a manager task');
set local role authenticated;
select cabinet_request_change('38000000-0000-4000-8000-000000000002','TEST change');
select is(cabinet_request_quota('38000000-0000-4000-8000-000000000002'),0,'Starter quota is consumed');
select throws_ok($$select cabinet_request_change('38000000-0000-4000-8000-000000000002','TEST overflow')$$,'PT429',null,'Second request is blocked by plan');
select * from finish();
rollback;
