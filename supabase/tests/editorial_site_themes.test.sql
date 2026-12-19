begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(12);
insert into auth.users(id,email) values
 ('39500000-0000-4000-8000-000000000001','theme-owner@example.invalid'),
 ('39500000-0000-4000-8000-000000000002','theme-other@example.invalid'),
 ('39500000-0000-4000-8000-000000000004','theme-manager@example.invalid');
insert into public.users(id,name,role) values
 ('39500000-0000-4000-8000-000000000001','TEST theme owner','owner'),
 ('39500000-0000-4000-8000-000000000002','TEST other owner','owner'),
 ('39500000-0000-4000-8000-000000000004','TEST theme manager','manager');
insert into workspace_members values
 ('10000000-0000-4000-8000-000000000001','39500000-0000-4000-8000-000000000001','owner');
insert into sites(id,workspace_id,name,subdomain,template_id,theme)
select '39500000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001',
 'TEST theme','test-tenant-theme',id,'{"key":"beauty"}' from templates where industry='beauty';
select private.publish_snapshot('39500000-0000-4000-8000-000000000003') as original \gset
set local role authenticated;
set local request.jwt.claims='{"sub":"39500000-0000-4000-8000-000000000001","aal":"aal1"}';
select lives_ok($$select save_editor_theme('39500000-0000-4000-8000-000000000003',null,'{"palette":"custom","brand":"#ffddff"}')$$,'Owner can save a brand palette');
select is((select theme->>'key' from sites where id='39500000-0000-4000-8000-000000000003'),'beauty','Design preserves industry identity');
select is((select snapshot->'theme'->>'design' from site_versions where id=:'original'),null,'Published theme stays separate from the draft');
select throws_ok($$select save_editor_theme('39500000-0000-4000-8000-000000000003',null,null)$$,'40001',null,'A stale editor cannot overwrite a newer theme');
select throws_ok($$select save_editor_theme('39500000-0000-4000-8000-000000000003','{"palette":"custom","brand":"#ffddff"}','{"palette":"custom","brand":"bad"}')$$,'22023',null,'Invalid branding input is rejected');
select throws_ok($$select save_editor_theme('39500000-0000-4000-8000-000000000003',
 '{"palette":"custom","brand":"#ffddff"}','{"palette":"rose","font":"modern"}')$$,
 '42501',null,'Cabinet owners cannot send font overrides');
set local request.jwt.claims='{"sub":"39500000-0000-4000-8000-000000000004","aal":"aal2"}';
select lives_ok($$select save_editor_theme('39500000-0000-4000-8000-000000000003',
 '{"palette":"custom","brand":"#ffddff"}','{"palette":"custom","brand":"#ffddff","tone":"dark","font":"modern"}')$$,
 'Admin can set background tone and font');
set local request.jwt.claims='{"sub":"39500000-0000-4000-8000-000000000001","aal":"aal1"}';
select lives_ok($$select save_editor_theme('39500000-0000-4000-8000-000000000003',
 '{"palette":"custom","brand":"#ffddff","tone":"dark","font":"modern"}','{"palette":"sea"}')$$,
 'Cabinet can change the palette after admin saves a font');
select is((select theme->'design'->>'tone' from sites where id='39500000-0000-4000-8000-000000000003'),'dark',
 'Cabinet palette changes preserve the administrator tone');
set local request.jwt.claims='{"sub":"39500000-0000-4000-8000-000000000002","aal":"aal1"}';
select throws_ok($$select save_editor_theme('39500000-0000-4000-8000-000000000003',null,null)$$,'42501',null,'Other owners cannot edit the site');
reset role;
select private.publish_snapshot('39500000-0000-4000-8000-000000000003') as updated \gset
select is((select snapshot->'theme'->'design'->>'font' from site_versions where id=:'updated'),'modern','Publishing copies the selected font and palette');
set local role authenticated;
set local request.jwt.claims='{"sub":"39500000-0000-4000-8000-000000000001","aal":"aal1"}';
select save_editor_theme('39500000-0000-4000-8000-000000000003','{"palette":"sea","tone":"dark","font":"modern"}',null);
select is((select theme->'design'->>'palette' from sites where id='39500000-0000-4000-8000-000000000003'),'default',
 'Cabinet reset restores the template palette while preserving admin controls');
select * from finish();
rollback;
