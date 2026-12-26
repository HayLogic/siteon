begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(2);

insert into auth.users(id,email) values('45000000-0000-4000-8000-000000000001','empty-shop@example.invalid');
insert into public.users(id,name,role) values('45000000-0000-4000-8000-000000000001','TEST empty shop manager','manager');
insert into public.workspaces(name,is_test) values('TEST empty shop',true) returning id as workspace \gset
set local role authenticated;
set local request.jwt.claims='{"sub":"45000000-0000-4000-8000-000000000001","aal":"aal2"}';
select create_client_site(:'workspace',id,'TEST empty catalog','test-empty-shop-catalog') as site from templates where industry='shop' \gset
select is(save_shop_catalog(:'site',0,'[]','[]'),1,'An untouched empty shop draft can save');
select is((select products from shop_catalogs where site_id=:'site'),'[]'::jsonb,'Saving creates no placeholder product');
select * from finish();
rollback;
