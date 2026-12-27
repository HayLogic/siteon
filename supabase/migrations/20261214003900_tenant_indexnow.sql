create table private.tenant_indexnow_jobs (
  site_id uuid primary key references public.sites on delete cascade,
  generation bigint not null default 1,
  pending boolean not null default true,
  next_at timestamptz not null default now(),
  attempts integer not null default 0,
  lease uuid,
  fingerprints jsonb not null default '{}'
);
alter table private.tenant_indexnow_jobs enable row level security;
create index tenant_indexnow_due on private.tenant_indexnow_jobs(next_at) where pending;

create function private.enqueue_tenant_indexnow() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='shop_catalogs' and tg_op='UPDATE' then
    if old.products=new.products and old.categories=new.categories then return null; end if;
  end if;
  if tg_table_name='sites' then
    if new.status<>'live' or (old.status='live' and old.custom_domain is not distinct from new.custom_domain
        and old.subdomain=new.subdomain and old.name=new.name) then return null; end if;
  end if;
  insert into private.tenant_indexnow_jobs(site_id)
  select s.id from public.sites s join public.workspaces w on w.id=s.workspace_id
    where s.id=(to_jsonb(new)->>case when tg_table_name='sites' then 'id' else 'site_id' end)::uuid
      and not w.is_test and not w.is_internal and (tg_table_name='site_versions' or s.status='live')
  on conflict(site_id) do update set
    generation=tenant_indexnow_jobs.generation+1,pending=true,attempts=0,
    next_at=least(tenant_indexnow_jobs.next_at,now()+interval '5 minutes');
  return null;
end
$$;

create trigger indexnow_publish after insert on public.site_versions
for each row execute function private.enqueue_tenant_indexnow();
create trigger indexnow_catalog after insert or update on public.shop_catalogs
for each row execute function private.enqueue_tenant_indexnow();
create trigger indexnow_site after update of status,custom_domain,subdomain,name on public.sites
for each row execute function private.enqueue_tenant_indexnow();

create function public.claim_tenant_indexnow() returns setof jsonb
language plpgsql security definer set search_path='' as $$
begin
  return query
  with due as (
    select j.site_id,v.id as version from private.tenant_indexnow_jobs j
    join public.sites s on s.id=j.site_id and s.status='live'
    join public.workspaces w on w.id=s.workspace_id and not w.is_test and not w.is_internal
    cross join lateral (select id from public.site_versions where site_id=s.id order by created_at desc,id desc limit 1) v
    where j.pending and j.next_at<=now()
    order by j.next_at limit 5 for update of j skip locked
  ), claimed as (
    update private.tenant_indexnow_jobs j set lease=gen_random_uuid(),next_at=now()+interval '5 minutes'
    from due where j.site_id=due.site_id returning j.site_id,j.generation,j.fingerprints,j.lease,due.version
  )
  select to_jsonb(c) from claimed c;
end
$$;

create function public.finish_tenant_indexnow(site uuid, token uuid, revision bigint, accepted jsonb)
returns void language sql security definer set search_path='' as $$
  update private.tenant_indexnow_jobs j set
    lease=null,
    fingerprints=coalesce(accepted,j.fingerprints),
    pending=case when j.generation<>revision then true when accepted is not null then false else j.attempts<7 end,
    attempts=case when accepted is not null or j.generation<>revision then 0 else j.attempts+1 end,
    next_at=now()+case when accepted is not null or j.generation<>revision then interval '5 minutes'
      else make_interval(mins=>least(360,5*(2^least(j.attempts,7))::int)) end
  where j.site_id=site and j.lease=token
$$;

revoke execute on function public.claim_tenant_indexnow(),public.finish_tenant_indexnow(uuid,uuid,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.claim_tenant_indexnow(),public.finish_tenant_indexnow(uuid,uuid,bigint,jsonb) to service_role;
