begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(14);
select ok((select limits @> '{"geo":true,"crm":true,"crm_reminders":true,"crm_tags":true,"crm_contacts":true,"crm_export":true,"crm_source_stats":true,"crm_users":3}'::jsonb from plans where code='start'),'Start includes GEO and three CRM users with all CRM features');

insert into auth.users(id,email,email_confirmed_at) values
  ('39300000-0000-4000-8000-000000000001','report-owner@example.invalid',now()),
  ('39300000-0000-4000-8000-000000000002','other-report-owner@example.invalid',now());
insert into public.users(id,name,role) values
  ('39300000-0000-4000-8000-000000000001','TEST report owner','owner'),
  ('39300000-0000-4000-8000-000000000002','TEST other report owner','owner');
insert into public.workspaces(id,name) values('39300000-0000-4000-8000-000000000003','TEST reports queue fixture');
insert into workspace_members values
  ('39300000-0000-4000-8000-000000000003','39300000-0000-4000-8000-000000000001','owner'),
  ('10000000-0000-4000-8000-000000000002','39300000-0000-4000-8000-000000000002','owner');
insert into sites(id,workspace_id,name,subdomain,template_id,status)
select '39300000-0000-4000-8000-000000000004','39300000-0000-4000-8000-000000000003','TEST reports','test-monthly-reports',id,'live'
from templates where industry='beauty';
insert into subscriptions(workspace_id,site_id,plan_id,status,price_amd)
select '39300000-0000-4000-8000-000000000003','39300000-0000-4000-8000-000000000004',id,'active',price_amd from plans where code='start';
insert into site_versions(id,workspace_id,site_id,snapshot) values
 ('39300000-0000-4000-8000-000000000005','39300000-0000-4000-8000-000000000003','39300000-0000-4000-8000-000000000004','{"pages":[{"slug":"","locale":"hy"}]}');

select is((resolve_public_tenant('test-monthly-reports.siteon.am','test-monthly-reports')->>'geo')::boolean,true,'Start resolves with GEO enabled');
select track_tenant_view('39300000-0000-4000-8000-000000000004','39300000-0000-4000-8000-000000000005','','hy',repeat('0',64));
select is((select visits from analytics_daily where site_id='39300000-0000-4000-8000-000000000004'),1,'Page view increments the site total');
select throws_ok($$select track_tenant_view('39300000-0000-4000-8000-000000000004','39300000-0000-4000-8000-000000000005','missing','hy',repeat('0',64))$$,
  '22023',null,'An unpublished page cannot be counted');

select date_trunc('month',now() at time zone 'Asia/Yerevan')::date as run_day \gset
insert into analytics_daily(workspace_id,site_id,date,visits,call_clicks,whatsapp_clicks,viber_clicks,telegram_clicks)
values ('39300000-0000-4000-8000-000000000003','39300000-0000-4000-8000-000000000004',:'run_day'::date-1,10,1,2,3,4),
 ('39300000-0000-4000-8000-000000000003','39300000-0000-4000-8000-000000000004',(:'run_day'::date-interval '1 month')::date-1,8,0,0,0,0);
insert into private.tenant_page_daily(site_id,day,path,visits) values
 ('39300000-0000-4000-8000-000000000004',:'run_day'::date-1,'/prices',6),
 ('39300000-0000-4000-8000-000000000004',:'run_day'::date-1,'/',4);
insert into leads(workspace_id,name,source,created_at,intake) values
 ('39300000-0000-4000-8000-000000000003','TEST site lead','form',(:'run_day'::date-1)::timestamp at time zone 'Asia/Yerevan','{"site_id":"39300000-0000-4000-8000-000000000004"}'),
 ('39300000-0000-4000-8000-000000000003','TEST unattributed','manual',(:'run_day'::date-1)::timestamp at time zone 'Asia/Yerevan','{}'),
 ('39300000-0000-4000-8000-000000000003','TEST next month','form',:'run_day'::date::timestamp at time zone 'Asia/Yerevan','{"site_id":"39300000-0000-4000-8000-000000000004"}');
select is(run_siteon_monthly_reports((:'run_day'::date-interval '1 month')::date+1),0,'A date other than the first does not generate reports');
select run_siteon_monthly_reports(:'run_day');
select is(run_siteon_monthly_reports(:'run_day'),0,'Retry generates no duplicate reports');
select id as report_id from monthly_site_reports where site_id='39300000-0000-4000-8000-000000000004' \gset
select ok((select metrics @> '{"visits":10,"leads":1,"sources":{"form":1},"calls":1,"whatsapp":2,"viber":3,"telegram":4,"full_month":false}'::jsonb
  from monthly_site_reports where id=:'report_id'),'Month and source totals exclude unattributed leads and the next month');
select is((select metrics#>>'{top_pages,0,path}' from monthly_site_reports where id=:'report_id'),'/prices','Top pages use tracked visits');
select is((select (previous_metrics->>'visits')::integer from monthly_site_reports where id=:'report_id'),8,'Prior month is retained for comparison');
select is((select count(*)::int from private.notification_jobs where entity_id=:'report_id' and kind='monthly_report'),1,'One report notification is queued');
select is(notification_details('monthly_report',:'report_id')->>'email','report-owner@example.invalid','Notification resolves the workspace owner');
set local role authenticated;
set local request.jwt.claims='{"sub":"39300000-0000-4000-8000-000000000001","aal":"aal1"}';
select is((select count(*)::int from monthly_site_reports where id=:'report_id'),1,'Owner sees their report');
set local request.jwt.claims='{"sub":"39300000-0000-4000-8000-000000000002","aal":"aal1"}';
select is((select count(*)::int from monthly_site_reports where id=:'report_id'),0,'Other owner cannot read the report');
select throws_ok($$select run_siteon_monthly_reports()$$,'42501',null,'Users cannot trigger the scheduler');
select * from finish();
rollback;
