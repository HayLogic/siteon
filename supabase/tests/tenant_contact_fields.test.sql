begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(3);
select ok(not private.validate_editor_fields(private.editor_fields('contacts'),'{"address":" "}',null),
  'An editor contact block requires the business address');
select ok(not private.validate_editor_fields(private.editor_fields('contacts'),
  '{"address":"TEST","latitude":"90.1","longitude":"44.51"}',null),'Coordinates are range-checked by the editor RPC');
select ok(private.validate_editor_fields(private.editor_fields('contacts'),
  '{"address":"TEST","latitude":"40.18","longitude":"44.51","tiktok":"https://www.tiktok.com/@siteon_am"}',null),
  'Valid coordinates and a TikTok link are accepted');
select * from finish();
rollback;
