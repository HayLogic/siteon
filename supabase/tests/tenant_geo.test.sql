begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(9);

select is((select count(*)::int from templates t
  where t.industry in ('beauty','dental','restaurant','auto','education','shop') and exists(select 1 from jsonb_array_elements(t.blocks_schema) b where b->>'type'='faq'
    and jsonb_array_length(b#>'{content,items}')=5 and private.editor_has_placeholder(b->'content'))),6,
  'All six templates supply five questions with draft answers');

insert into workspaces(name,is_test) values('TEST GEO fixture',false) returning id as workspace \gset
insert into workspaces(name,is_test) values('TEST GEO excluded',true) returning id as test_workspace \gset
insert into sites(workspace_id,name,subdomain,template_id,status)
select :'workspace','TEST GEO fixture','test-geo-fixture',id,'live' from templates where industry='shop' returning id as site \gset
insert into sites(workspace_id,name,subdomain,template_id,status)
select :'test_workspace','TEST GEO excluded','test-geo-excluded',id,'live' from templates where industry='shop' returning id as test_site \gset
insert into pages(workspace_id,site_id,slug,title) values(:'workspace',:'site','shop','TEST catalog');
select is((select jsonb_array_length(b#>'{content,items}') from pages p
  cross join lateral jsonb_array_elements(p.blocks) b where p.site_id=:'site' and b->>'type'='faq'),5,
  'New shop drafts get the FAQ on the catalog page');

select throws_ok(format('insert into site_versions(workspace_id,site_id,snapshot) values(%L,%L,%L)',
  :'workspace',:'site',jsonb_build_object('pages',jsonb_build_array(jsonb_build_object('slug','shop','blocks',
    jsonb_build_array(private.tenant_faq_draft('shop')))))),'PT424',null,'Unreviewed draft FAQ cannot publish');

insert into site_versions(workspace_id,site_id,snapshot)
select :'workspace',:'site',jsonb_build_object('pages',jsonb_build_array(jsonb_build_object('slug','shop','blocks',
  jsonb_build_array(jsonb_set(private.tenant_faq_draft('shop'),'{content,items}',
    '[{"question":"One?","answer":"First."},{"question":"Two?","answer":"Second."},
      {"question":"Three?","answer":"Third."},{"question":"Four?","answer":"Fourth."}]')))));
insert into site_versions(workspace_id,site_id,snapshot) values(:'test_workspace',:'test_site','{"pages":[]}');
select ok(exists(select 1 from private.tenant_indexnow_jobs where site_id=:'site' and pending),'Publication queues IndexNow');
select ok(not exists(select 1 from private.tenant_indexnow_jobs where site_id=:'test_site'),'Test sites never enqueue IndexNow');

select (job->>'lease') as token,(job->>'generation') as generation
from claim_tenant_indexnow() job where job->>'site_id'=:'site' \gset
select is((select count(*)::int from claim_tenant_indexnow() j where j->>'site_id'=:'site'),0,
  'Claimed sites are throttled');
select finish_tenant_indexnow(:'site',:'token',:'generation',null);
select ok(exists(select from private.tenant_indexnow_jobs where site_id=:'site' and attempts=1 and pending and next_at>now()),
  'Failed delivery schedules a retry');

insert into shop_catalogs(site_id,workspace_id,products,categories) values(:'site',:'workspace','[]','[]');
select ok(exists(select from private.tenant_indexnow_jobs where site_id=:'site' and generation>:'generation'::bigint),
  'A live shop catalog change schedules indexing');
select ok(exists(select from shop_catalogs where site_id=:'site' and updated_at is not null),
  'The catalog version has a sitemap timestamp');
select * from finish();
rollback;
