alter type public.site_status add value 'archived';

drop function public.create_client_site(uuid,uuid,text,text);
create function public.create_client_site(client uuid, template uuid, title text, slug text, confirmed boolean default false)
returns uuid language plpgsql security definer set search_path='' as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  perform 1 from public.workspaces where id=client and not is_internal for update;
  if not found then raise invalid_parameter_value; end if;
  if confirmed is distinct from true and exists (
    select 1 from public.sites where workspace_id=client and status<>'archived'
  ) then raise exception 'Confirm additional site' using errcode='PT409'; end if;
  return private.create_onboarding_draft(client,template,title,slug);
end
$$;

create or replace function private.link_onboarding_site() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  update public.subscriptions s set site_id=new.id
  from private.onboardings o where o.workspace_id=new.workspace_id and s.id=o.subscription_id
    and s.site_id is null and s.status<>'ended';
  update private.onboardings o set site_id=new.id
  where o.workspace_id=new.workspace_id and o.payment_id is null
    and o.site_id is null and o.approved_at is null;
  if found then
    update public.tasks set site_id=new.id,done=false
    where workspace_id=new.workspace_id and site_id is null and kind='build_site';
  end if;
  return null;
end
$$;

create function public.archive_draft_site(site uuid) returns void
language plpgsql security definer set search_path='' as $$
declare target public.sites%rowtype;
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  perform 1 from public.workspaces w join public.sites s on s.workspace_id=w.id
    where s.id=site and not w.is_internal for update of w;
  if not found then raise invalid_parameter_value; end if;
  select * into strict target from public.sites where id=site for update;
  if target.status='archived' then return; end if;
  if target.status<>'draft' or target.published_at is not null or exists(
    select 1 from public.site_versions where site_id=site
  ) then raise exception 'Only unpublished drafts can be archived' using errcode='PT409'; end if;

  update public.sites set status='archived',billing_suspended_at=null,retain_until=null where id=site;
  update public.subscriptions set site_id=null where site_id=site;
  update private.onboardings set site_id=null,review_draft=null where site_id=site;
  update public.tasks set site_id=null,done=false
  where site_id=site and kind='build_site'
    and exists(select 1 from private.onboardings where workspace_id=target.workspace_id);
end
$$;

create function private.guard_archived_site() returns trigger
language plpgsql set search_path='' as $$
begin
  if old.status='archived' then raise exception 'Site is archived' using errcode='PT409'; end if;
  return new;
end
$$;
create trigger guard_archived_site before update on public.sites
  for each row execute function private.guard_archived_site();

revoke execute on function public.create_client_site(uuid,uuid,text,text,boolean),public.archive_draft_site(uuid) from public,anon;
grant execute on function public.create_client_site(uuid,uuid,text,text,boolean),public.archive_draft_site(uuid) to authenticated;
