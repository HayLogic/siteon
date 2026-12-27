begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(20);

insert into auth.users(id,email) values
 ('48000000-0000-4000-8000-000000000001','language-manager@example.invalid'),
 ('48000000-0000-4000-8000-000000000002','language-owner@example.invalid');
insert into public.users(id,name,role) values
 ('48000000-0000-4000-8000-000000000001','TEST manager','manager'),
 ('48000000-0000-4000-8000-000000000002','TEST owner','owner');
insert into public.workspaces(name,is_test) values('TEST language billing',true) returning id as workspace \gset
insert into public.workspace_members(workspace_id,user_id,role)
 values(:'workspace','48000000-0000-4000-8000-000000000002','owner');
insert into public.sites(workspace_id,name,subdomain,template_id,status,published_at)
 select :'workspace','TEST language site','test-language-billing',id,'live',now()
 from templates where industry='beauty' returning id as tenant \gset
insert into public.pages(workspace_id,site_id,slug,title,"order")
 select :'workspace',:'tenant',slug,'TEST '||slug,n-1 from unnest(array['','services','about','contact']) with ordinality p(slug,n);
update pages set blocks='[]' where site_id=:'tenant';
insert into public.site_versions(workspace_id,site_id,snapshot)
 select :'workspace',:'tenant',jsonb_build_object('pages',jsonb_agg(to_jsonb(p))) from pages p where site_id=:'tenant';
insert into public.subscriptions(workspace_id,site_id,plan_id,status,price_amd,postpaid,contract_start,contract_end,next_charge_at)
 select :'workspace',:'tenant',id,'active',5000,true,
   (now() at time zone 'Asia/Yerevan')::date-28,(now() at time zone 'Asia/Yerevan')::date+320,(now() at time zone 'Asia/Yerevan')::date+2
 from plans where code='start' returning id as subscription \gset

set local role authenticated;
set local request.jwt.claims='{"sub":"48000000-0000-4000-8000-000000000002","aal":"aal1"}';
select throws_ok(format('select manage_site_language(%L,%L,%L)',:'tenant','ru','enable'),'42501',null,
  'The owner cannot enable a paid language directly');
select request_site_language(:'tenant','ru');
select request_site_language(:'tenant','ru');
select is((select count(*)::integer from change_requests where site_id=:'tenant'),1,'Owner requests are recorded once');
select is((next_subscription_invoice(:'subscription')->>'amount')::integer,5000,'Base amount applies with no add-ons');

set local request.jwt.claims='{"sub":"48000000-0000-4000-8000-000000000001","aal":"aal2"}';
select manage_site_language(:'tenant','ru','enable');
select is((select count(*)::integer from pages where site_id=:'tenant' and locale='ru'),4,'Enable creates all four translated drafts');
select is(published_site_languages(:'tenant'),'{}'::jsonb,'Draft languages stay private');
select is((next_subscription_invoice(:'subscription')->>'amount')::integer,5000,'An unpublished language is free');
set local request.jwt.claims='{"sub":"48000000-0000-4000-8000-000000000002","aal":"aal1"}';
select throws_ok(format('select save_language_catalog(%L,%L,%L)',:'tenant','ru','{}'),'42501',null,
  'Owner cannot edit an unpublished translated catalog');

set local request.jwt.claims='{"sub":"48000000-0000-4000-8000-000000000001","aal":"aal2"}';
select manage_site_language(:'tenant','ru','ready');
select ok(published_site_languages(:'tenant')?'ru','Ready language becomes public');
select is((next_subscription_invoice(:'subscription')->>'amount')::integer,7000,'The next bill includes one active language');
select manage_site_language(:'tenant','en','enable');
select manage_site_language(:'tenant','en','ready');
select is((next_subscription_invoice(:'subscription')->>'amount')::integer,9000,'The next bill includes both active languages');
reset role;
select is(private.language_invoice_total(private.language_invoice_lines(:'tenant',(now() at time zone 'Asia/Yerevan')::date,5000)),
  5000,'The charge does not retroactively change on the activation date');
select run_siteon_billing((now() at time zone 'Asia/Yerevan')::date+2) \g /dev/null
select is((select amount from payments where subscription_id=:'subscription'),9000,'The billing job persists the full total');
select is((select jsonb_array_length(line_items) from payments where subscription_id=:'subscription'),3,'The invoice stores three immutable lines');
set local role authenticated;
select manage_site_language(:'tenant','ru','disable');
select ok(not (published_site_languages(:'tenant')?'ru'),'Disabling removes the public language');
select is((next_subscription_invoice(:'subscription')->>'amount')::integer,7000,'Disabling removes the add-on from the following bill');
select is((select amount from payments where subscription_id=:'subscription'),9000,'Disabling keeps the issued invoice intact');
select throws_ok('select set_language_addon_rate(2400)','42501',null,'Managers cannot change the default rate');
reset role;
update private.language_addon_rates set amount=2400;
set local role authenticated;
select is((next_subscription_invoice(:'subscription')->>'amount')::integer,7000,'A rate change leaves existing add-ons at the locked price');
reset role;
select run_siteon_billing((select next_charge_at from subscriptions where id=:'subscription')) \g /dev/null
select is((select amount from payments where subscription_id=:'subscription' order by due_at desc limit 1),
  7000,'The next issued invoice contains one add-on');
set local role authenticated;
select manage_site_language(:'tenant','en','disable');
reset role;
select run_siteon_billing((select next_charge_at from subscriptions where id=:'subscription')) \g /dev/null
select is((select amount from payments where subscription_id=:'subscription' order by due_at desc limit 1),
  5000,'The next issued invoice returns to the base price');
select * from finish();
rollback;
