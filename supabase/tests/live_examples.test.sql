begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(13);

insert into auth.users(id,email) values('47000000-0000-4000-8000-000000000001','tourism-test@example.invalid');
insert into public.users(id,name,role) values('47000000-0000-4000-8000-000000000001','TEST Tourism manager','manager');
insert into private.onboarding_terms(version,body,published_at) values('test-tourism','TEST contract','infinity');
insert into private.privacy_policies(version,body,published_at) values('test-tourism-privacy','TEST privacy','infinity');
select ok(exists(select 1 from jsonb_array_elements(industry_catalog()->'templates') t where t->>'industry'='tourism' and t->>'name'='Տուրիզմ'),
  'Tourism is selectable in the shared catalog');
select register_start_offer('47000000-0000-4000-8000-000000000002','TEST tourism','+37410000000',
  'tourism-client@example.invalid','{}','{"industry":"tourism","address":"TEST address"}',null,
  'test-tourism',true,'test-tourism-privacy') as ticket \gset
select is((select array_agg(p.slug order by p.slug) from private.onboardings o join pages p on p.site_id=o.site_id
  where o.token=:'ticket'),array['','about','contact','services'],'Tourism signup creates four pages');
select is((select industry from workspaces w join private.onboardings o on o.workspace_id=w.id
  where o.token=:'ticket'),'tourism','Tourism signup retains the selected industry');

insert into workspaces(name,is_internal,is_example) values('TEST isolated example',true,true) returning id as workspace \gset
insert into sites(workspace_id,name,subdomain,template_id,status)
select :'workspace','TEST isolated example','test-example-guard',id,'live' from templates where industry='shop' returning id as site \gset
insert into site_versions(workspace_id,site_id,snapshot) values(:'workspace',:'site','{"pages":[]}') returning id as version \gset
insert into shop_catalogs(site_id,workspace_id,products,categories) values(:'site',:'workspace','[]','[]');
select ok((public.resolve_public_tenant('test-example-guard.siteon.am','test-example-guard')->>'example')::boolean,
  'Public routing identifies the example');
select ok((public.read_public_tenant(:'site',:'version')->>'test')::boolean,
  'The public tenant is marked for noindex even when the workspace is not a test workspace');
select ok(public.read_public_shop(:'site',:'version') is not null,'Example catalog is still readable');
select ok((public.read_public_tenant(:'site',:'version')->'exampleShop') is not null,
  'Example catalog is included with the read-only tenant snapshot');
select throws_ok(format('select submit_tenant_lead(%L,%L,%L,%L,%L,%L,%L,%L,%L)',
  :'site',:'version','contact','hy','TEST','+37410000000','','{}','test'),'22023',null,'Direct contact form RPC is blocked');
select throws_ok(format('select submit_shop_order(%L,%L,%L,%L,%L,%L,%L)',
  :'site',:'version','{"name":"TEST","phone":"+37410000000","method":"pickup","consent":true}','[]','{}','test',gen_random_uuid()),
  '22023',null,'Direct checkout RPC is blocked');
select throws_ok(format('insert into subscriptions(workspace_id,plan_id,price_amd) select %L,id,5000 from plans where code=%L',
  :'workspace','start'),'42501',null,'Examples cannot acquire billable subscriptions');
select is((select count(*)::int from payments where workspace_id=:'workspace'),0,'Examples have no invoices');
select is((select count(*)::int from leads where workspace_id=:'workspace'),0,'Examples have no leads or orders');
select is((select count(*)::int from private.notification_jobs j join leads l on l.id=j.entity_id where l.workspace_id=:'workspace'),0,
  'Examples have no lead or order notifications');
select * from finish();
rollback;
