begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(6);

insert into public.workspaces(name,is_test)
values ('TEST unpaid signup',true),('TEST paid signup',true),('TEST published signup',true),('TEST published after signup',true);
insert into public.leads(workspace_id,name,source)
select id,name,'manual' from workspaces where name in ('TEST unpaid signup','TEST paid signup','TEST published signup','TEST published after signup');
insert into public.subscriptions(workspace_id,plan_id,price_amd)
select w.id,p.id,p.price_amd from workspaces w cross join plans p
where p.code='start' and w.name in ('TEST unpaid signup','TEST paid signup','TEST published signup','TEST published after signup');
insert into public.payments(workspace_id,subscription_id,amount,due_at)
select s.workspace_id,s.id,5000,current_date
from subscriptions s join workspaces w on w.id=s.workspace_id
where w.name in ('TEST unpaid signup','TEST paid signup','TEST published signup','TEST published after signup');
insert into private.onboardings(lead_id,workspace_id,subscription_id,payment_id,accepted_at)
select l.id,w.id,s.id,p.id,now() from workspaces w join leads l on l.workspace_id=w.id
join subscriptions s on s.workspace_id=w.id join payments p on p.subscription_id=s.id
where w.name in ('TEST unpaid signup','TEST paid signup','TEST published signup','TEST published after signup');
update payments p set status='paid',provider='bank_transfer',provider_ref='TEST paid',paid_at=now()
from workspaces w where w.id=p.workspace_id and w.name='TEST paid signup';
insert into public.sites(workspace_id,name,subdomain,template_id,status,published_at)
select w.id,w.name,case when w.name='TEST published signup' then 'test-cleanup-published' else 'test-cleanup-later' end,
  t.id,'live',case when w.name='TEST published signup' then now()-interval '1 day' else now()+interval '1 minute' end
from workspaces w cross join templates t
where w.name in ('TEST published signup','TEST published after signup') and t.industry='beauty';
insert into public.payments(workspace_id,subscription_id,amount,due_at)
select s.workspace_id,s.id,5000,current_date+1 from subscriptions s join workspaces w on w.id=s.workspace_id
where w.name='TEST unpaid signup';

select private.cancel_prepaid_signup_invoices();
select private.cancel_prepaid_signup_invoices();
select is((select p.status from payments p join workspaces w on w.id=p.workspace_id
  where w.name='TEST unpaid signup' and due_at=current_date),'cancelled','Pending prepaid signup invoice is cancelled');
select is((select p.status from payments p join workspaces w on w.id=p.workspace_id
  where w.name='TEST paid signup'),'paid','The paid signup invoice is preserved');
select is((select p.status from payments p join workspaces w on w.id=p.workspace_id
  where w.name='TEST published signup'),'pending','An invoice created after first publication is preserved');
select is((select p.status from payments p join workspaces w on w.id=p.workspace_id
  where w.name='TEST unpaid signup' and due_at=current_date+1),'pending','An unrelated invoice is preserved');
select is((select count(*)::int from audit_log a join workspaces w on w.id=a.workspace_id
  where w.name='TEST unpaid signup' and a.action='cancel' and a.after->>'note'='postpaid migration'),1,
  'The cleanup logs its reason once per invoice');
select is((select p.status from payments p join workspaces w on w.id=p.workspace_id
  where w.name='TEST published after signup'),'cancelled','A signup invoice issued before publication is cancelled even if the site is now live');
select * from finish();
rollback;
