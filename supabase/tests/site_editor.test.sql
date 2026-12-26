begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(16);

insert into auth.users (id,email) values ('22000000-0000-4000-8000-000000000001','manager-sites@example.invalid');
insert into public.users (id,name,role) values ('22000000-0000-4000-8000-000000000001','TEST manager','manager');

with split as (
  select private.split_tenant_pages('22000000-0000-4000-8000-000000000001',
    '[{"slug":"","title":"Legacy","seo":{"title":"Legacy SEO"},"blocks":[
      {"id":"services","type":"services","enabled":true,"content":{"title":"Legacy services"}},
      {"id":"map","type":"map","enabled":true,"content":{"address":"Legacy address"}}
    ]},{"slug":"services","title":"Existing","blocks":[
      {"id":"services","type":"services","enabled":true,"content":{"title":"Existing services"}}
    ]}]') pages
)
select is((select count(distinct b->>'id')::integer from split cross join lateral jsonb_array_elements(pages) p
  cross join lateral jsonb_array_elements(p->'blocks') b where p->>'slug'='services' and b->>'type'='services'),2,
  'The split retains both blocks when the destination already has the same block ID');
with split as (
  select private.split_tenant_pages('22000000-0000-4000-8000-000000000001',
    '[{"slug":"","title":"Legacy","blocks":[{"id":"map","type":"map","enabled":true,"content":{"address":"Legacy address"}}]}]') pages
)
select is((select b#>>'{content,address}' from split cross join lateral jsonb_array_elements(pages) p
  cross join lateral jsonb_array_elements(p->'blocks') b where p->>'slug'='contact' and b->>'type'='contacts'),
  'Legacy address','The original map address is reused from the contact block');

set local role authenticated;
set local request.jwt.claims = '{"sub":"22000000-0000-4000-8000-000000000001","aal":"aal2"}';
select create_client_site('10000000-0000-4000-8000-000000000001',
  (select id from templates where industry = 'beauty'),'TEST site','test-site-fixture') as site_id \gset
select id as page_id from pages where site_id = :'site_id' and slug='' \gset
select is((select array_agg(slug order by "order") from pages where site_id=:'site_id'),
  array['','services','about','contact'],'Every template creates the four public routes');
select is((select sum(jsonb_array_length(blocks))::integer from pages where site_id=:'site_id'),13,
  'The template blocks and three optional summaries are retained across the new pages');
select throws_ok(
  $$select create_client_site('10000000-0000-4000-8000-000000000002',
    (select id from templates where industry = 'beauty'),'Duplicate','TEST-SITE-FIXTURE')$$,
  '23505',null,'Subdomains are unique and normalized');
select throws_ok(format('select publish_client_site(%L)', :'site_id'),'PT422',null,'Publishing rejects bracket placeholders');
select throws_ok(format('select save_site_page(%L,%L,0,%L)', :'site_id', :'page_id',
  '[{"id":"contact","type":"contact","enabled":true,"content":{"phone":"not a phone"}}]'),
  '22023',null,'Invalid field values never reach the draft');
select save_site_page(:'site_id',:'page_id',0,'[{"id":"hero","type":"hero","enabled":true,"content":{"title":"Ready"}}]');
select throws_ok(format('select publish_client_site(%L)', :'site_id'),'PT422',null,
  'Publishing still sees placeholders on other pages after the home page is cleared');
select save_editor_pages(:'site_id',(
  select jsonb_agg(jsonb_build_object('id',id,'revision',revision,'blocks','[]'::jsonb,
    'seo',case when slug='about' then '{"title":"TEST SEO"}'::jsonb else '{}'::jsonb end))
  from pages where site_id=:'site_id' and slug<>''
));
select is((select seo->>'title' from pages where site_id=:'site_id' and slug='about'),'TEST SEO',
  'Grouped editor saves can persist individual page SEO');
select publish_client_site(:'site_id') as first_version \gset
select is((select status::text from sites where id = :'site_id'),'live','Publish marks site live');
select save_site_page(:'site_id',:'page_id',1,'[{"id":"hero","type":"hero","enabled":false,"content":{"title":"changed"}}]');
select is((select revision from pages where id = :'page_id'),2,'Draft save increments its revision');
select throws_ok(format('select save_site_page(%L,%L,0,%L)', :'site_id', :'page_id','[]'),
  '40001',null,'Stale editors cannot overwrite saved drafts');
select restore_site_version(:'site_id',:'first_version');
select is((select blocks->0->'content'->>'title' from pages where id = :'page_id'),'Ready','Restore loads the version into the draft');
select publish_client_site(:'site_id') from generate_series(1,10) \g /dev/null
select is((select count(*)::int from site_versions where site_id = :'site_id'),10,'Keeps ten published versions');
select ok(not exists (select 1 from site_versions where id = :'first_version'),'Prunes the oldest version');
select set_site_suspension(:'site_id',true);
select set_site_suspension(:'site_id',false);
select is((select status::text from sites where id = :'site_id'),'live','Unsuspending restores the published site');

select * from finish();
rollback;
