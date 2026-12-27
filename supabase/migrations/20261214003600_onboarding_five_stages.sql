create or replace function public.onboarding_progress(client uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare o private.onboardings%rowtype; tenant public.sites%rowtype; stage integer; started boolean;
begin
  if not private.is_team() and private.cabinet_role(client) is distinct from 'owner' then raise insufficient_privilege; end if;
  select * into o from private.onboardings where workspace_id=client;
  if not found then return null; end if;
  select * into tenant from public.sites where id=o.site_id;
  select exists(select 1 from public.audit_log a where a.workspace_id=client
    and a.action='confirm_handover' and a.entity='subscriptions') into started;
  stage:=case
    when started then 4
    when tenant.published_at is not null or
      (o.review_draft is not null and o.review_draft=private.onboarding_draft(o.site_id)) then 3
    when o.data_ready_at is not null then 2
    when exists(select 1 from public.workspace_members m join auth.users u on u.id=m.user_id
      where m.workspace_id=client and m.role='owner' and u.email_confirmed_at is not null) then 1
    else 0 end;
  return jsonb_build_object('stage',stage,'site',o.site_id,'published',tenant.published_at is not null);
end
$$;
