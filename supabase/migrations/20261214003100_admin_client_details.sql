alter table private.onboardings add column reference_code text unique;

update private.onboardings
set reference_code=private.invoice_reference(accepted_at)
where accepted_at is not null;

create function private.assign_onboarding_reference() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.accepted_at is not null and new.reference_code is null then
    new.reference_code:=private.invoice_reference(new.accepted_at);
  end if;
  return new;
end
$$;
create trigger assign_onboarding_reference before insert or update of accepted_at on private.onboardings
  for each row execute function private.assign_onboarding_reference();

create function public.team_client_details(client uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  return (
    select jsonb_build_object('contact',coalesce(nullif(l.intake->>'contact_name',''),owner.name),
      'email',coalesce(owner.email,l.email),'registered_at',coalesce(o.accepted_at,w.created_at),
      'reference',o.reference_code)
    from public.workspaces w
    left join private.onboardings o on o.workspace_id=w.id
    left join public.leads l on l.id=o.lead_id
    left join lateral (
      select u.name,a.email from public.workspace_members m
      join public.users u on u.id=m.user_id
      join auth.users a on a.id=m.user_id
      where m.workspace_id=w.id and m.role='owner'
      order by (lower(a.email)=lower(l.email)) desc nulls last,m.user_id limit 1
    ) owner on true
    where w.id=client and not w.is_internal
  );
end
$$;
revoke execute on function public.team_client_details(uuid) from public,anon;
grant execute on function public.team_client_details(uuid) to authenticated;
