begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(6);

insert into auth.users(id,email) values ('39400000-0000-4000-8000-000000000001','wallet-settings@example.invalid');
insert into public.users(id,name,role) values ('39400000-0000-4000-8000-000000000001','TEST wallet settings','manager');
set local role authenticated;
set local request.jwt.claims='{"sub":"39400000-0000-4000-8000-000000000001","aal":"aal2"}';

select lives_ok($$select set_onboarding_settings('test-wallet-version','TEST terms','ID-123 456','https://example.com/payment?ref=1','','TEST Bank','TEST-123','TEST Recipient','','')$$,
  'Saves a wallet ID and an HTTPS payment link');
select is(onboarding_payment_settings()->>'idram','ID-123 456','Wallet ID is preserved');
select is(onboarding_payment_settings()->>'telcell','https://example.com/payment?ref=1','HTTPS link is preserved');
select throws_ok($$select set_onboarding_settings('','','http://example.com','','','TEST Bank','TEST-123','TEST Recipient','','')$$,'22023',null,'HTTP is rejected');
select throws_ok($$select set_onboarding_settings('','',repeat('A',61),'','','TEST Bank','TEST-123','TEST Recipient','','')$$,'22023',null,'A wallet ID cannot exceed 60 characters');
select throws_ok($$select set_onboarding_settings('test-wallet-version','TEST replacement','ID7','','','TEST Bank','TEST-123','TEST Recipient','','')$$,'23505',null,'Contract versions cannot be reused');
select * from finish();
rollback;
