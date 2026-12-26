alter table public.payments drop constraint payments_status_check;
alter table public.payments add constraint payments_status_check check (status in ('pending','paid','void','cancelled'));

create function private.cancel_prepaid_signup_invoices() returns void
language plpgsql security definer set search_path='' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('siteon:billing',0));
  with cancelled as (
    update public.payments p set status='cancelled'
    from private.onboardings o
    where o.payment_id=p.id and o.subscription_id=p.subscription_id and o.workspace_id=p.workspace_id
      and p.status='pending' and p.paid_at is null
      and not exists (
        select 1 from public.sites s where s.workspace_id=o.workspace_id and (
          s.published_at<=p.created_at
          or exists(select 1 from public.site_versions v where v.site_id=s.id and v.created_at<=p.created_at)
          or exists(select 1 from public.audit_log a where a.workspace_id=o.workspace_id and a.entity='sites'
            and a.entity_id=s.id::text and (a.after->>'published_at')::timestamptz<=p.created_at)
          or (s.status in ('live','suspended') and s.published_at is null)
        )
      )
    returning p.id,p.workspace_id
  ), reminders as (
    update public.billing_reminders r set status='cancelled'
    from cancelled c where r.payment_id=c.id and r.status='queued'
  ), reviews as (
    update public.payment_reviews r set status='rejected',reason='Հաշիվը չեղարկվել է հետվճարային կարգին անցնելու պատճառով։',decided_at=now()
    from cancelled c where r.payment_id=c.id and r.status='awaiting'
    returning r.task_id
  ), tasks as (
    update public.tasks t set done=true from reviews r where t.id=r.task_id
  )
  insert into public.audit_log(workspace_id,action,entity,entity_id,before,after)
  select workspace_id,'cancel','payments',id::text,'{"status":"pending"}','{"status":"cancelled","note":"postpaid migration"}'
  from cancelled;
end
$$;
revoke execute on function private.cancel_prepaid_signup_invoices() from public,anon,authenticated;
select private.cancel_prepaid_signup_invoices();
