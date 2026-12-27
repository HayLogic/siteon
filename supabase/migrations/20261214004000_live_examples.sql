alter table public.workspaces add column is_example boolean not null default false,
  add constraint example_workspace_is_internal check (not is_example or is_internal);
drop index public.one_internal_workspace;
create unique index one_internal_workspace on public.workspaces (is_internal) where is_internal and not is_example;

create or replace function private.sales_workspace() returns uuid
language sql stable security definer set search_path=''
as $$ select id from public.workspaces where is_internal and not is_example $$;

insert into public.templates(name,industry,blocks_schema,theme_defaults)
select 'Տուրիզմ','tourism',
  (select jsonb_agg(b order by n) from jsonb_array_elements(t.blocks_schema) with ordinality x(b,n) where b->>'type'<>'faq')
  ||jsonb_build_array(jsonb_build_object('id','faq','type','faq','enabled',true,'fields',private.editor_fields('faq'),
    'content','{"title":"Հաճախ տրվող հարցեր","items":[
      {"question":"Ուղևորության համար վիզա պե՞տք է։","answer":"[Նշեք պաշտոնական պահանջները կամ ստուգման հղումը]"},
      {"question":"Ինչպե՞ս վճարել տուրի համար։","answer":"[Նշեք վճարման հաստատված եղանակները]"},
      {"question":"Ինչպե՞ս չեղարկել ամրագրումը։","answer":"[Նշեք չեղարկման իրական պայմանները]"},
      {"question":"Ի՞նչ է ներառված գնացուցակում։","answer":"[Նշեք ներառված ծառայությունները]"},
      {"question":"Որտեղի՞ց են մեկնում խմբերը։","answer":"[Նշեք հանդիպման կետը]"}]}'::jsonb)),
  jsonb_build_object('key','tourism','design',jsonb_build_object('palette','sea'))
from public.templates t where t.industry='beauty' on conflict(industry) do nothing;

create or replace function private.live_tenant_workspace(tenant uuid, revision uuid)
returns uuid language sql stable security definer set search_path=''
as $$
  select s.workspace_id from public.sites s join public.workspaces w on w.id=s.workspace_id
  where s.id=tenant and s.status='live' and not w.is_example and revision=(
    select id from public.site_versions where site_id=s.id order by created_at desc,id desc limit 1
  )
$$;

create or replace function public.read_public_shop(tenant uuid, version uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('products',coalesce(c.products,'[]'),'categories',coalesce(c.categories,'[]'),
    'updatedAt',to_jsonb(c)->'updated_at')
  from public.sites s join public.templates t on s.template_id=t.id
  left join public.shop_catalogs c on c.site_id=s.id
  where s.id=tenant and t.industry='shop' and s.status='live' and version=(
    select id from public.site_versions where site_id=s.id order by created_at desc,id desc limit 1)
$$;

create or replace function public.read_public_tenant(tenant uuid, revision uuid)
returns jsonb language sql stable security definer set search_path=''
as $$
  select jsonb_build_object('id',s.id,'workspaceId',s.workspace_id,'name',s.name,
    'subdomain',s.subdomain,'customDomain',s.custom_domain,'industry',t.industry,
    'theme',v.snapshot->'theme','logoPath',v.snapshot->'logoPath','publishedAt',v.created_at,'test',w.is_test or w.is_example,'example',w.is_example,
    'pages',coalesce((select jsonb_agg(jsonb_build_object('slug',p->'slug','title',p->'title',
      'locale',p->'locale','seo',p->'seo','blocks',p->'blocks'))
      from jsonb_array_elements(v.snapshot->'pages') p),'[]'::jsonb))
  from public.sites s join public.templates t on t.id=s.template_id
  join public.workspaces w on w.id=s.workspace_id
  join lateral (
    select id,snapshot,created_at from public.site_versions where site_id=s.id
    order by created_at desc,id desc limit 1
  ) v on v.id=revision
  where s.id=tenant and s.status='live'
$$;

create function private.reject_example_activity() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if exists(select 1 from public.workspaces where id=new.workspace_id and is_example) then
    raise exception 'Example workspaces do not record activity' using errcode='42501';
  end if;
  return new;
end
$$;

do $$
declare relation text;
begin
  foreach relation in array array['leads','analytics_daily','subscriptions','payments','tasks','change_requests'] loop
    execute format('create trigger reject_example_activity before insert or update on public.%I for each row execute function private.reject_example_activity()',relation);
  end loop;
end
$$;

create function public.seed_live_examples(examples jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare entry jsonb; tenant public.sites%rowtype; template uuid; business text; workspace uuid;
  block_page jsonb; next_snapshot jsonb; current_snapshot jsonb; total integer:=0;
  expected jsonb:='{"example-tour":"tourism","example-clinic":"dental","example-beauty":"beauty",
    "example-shop":"shop","example-education":"education","example-restaurant":"restaurant"}';
begin
  perform pg_advisory_xact_lock(hashtext('siteon:seed-live-examples'));
  lock table public.workspaces in share row exclusive mode;
  if jsonb_typeof(examples)<>'array' or jsonb_array_length(examples)<>6 or
    (select count(distinct x->>'slug') from jsonb_array_elements(examples) x)<>6 then raise invalid_parameter_value; end if;
  for entry in select value from jsonb_array_elements(examples) loop
    if (expected->>(entry->>'slug')) is distinct from entry->>'industry' or not (expected ? (entry->>'slug')) then
      raise invalid_parameter_value;
    end if;
    business:=btrim(entry->>'name');
    if business is null or business='' or exists(select 1 from public.workspaces w where not w.is_internal
      and regexp_replace(lower(w.name),'[^[:alnum:]]','','g')=regexp_replace(lower(business),'[^[:alnum:]]','','g')) then
      raise exception 'Example name conflicts with the client list';
    end if;
    select id into strict template from public.templates where industry=entry->>'industry';
    select * into tenant from public.sites where subdomain=entry->>'slug' for update;
    if found then
      workspace:=tenant.workspace_id;
      if not exists(select 1 from public.workspaces where id=workspace and is_example) then
        raise exception 'Example subdomain belongs to an existing site';
      end if;
      update public.workspaces set name=business,industry=entry->>'industry' where id=workspace;
      update public.sites set name=business,template_id=template,theme=entry->'theme',logo_path=entry->>'logoPath' where id=tenant.id;
    else
      insert into public.workspaces(name,industry,status,is_internal,is_example)
        values(business,entry->>'industry','active',true,true) returning id into workspace;
      insert into public.sites(workspace_id,template_id,name,subdomain,theme,logo_path)
        values(workspace,template,business,entry->>'slug',entry->'theme',entry->>'logoPath') returning * into tenant;
    end if;
    for block_page in select value from jsonb_array_elements(entry->'pages') loop
      insert into public.pages(workspace_id,site_id,slug,title,blocks,"order")
        values(workspace,tenant.id,block_page->>'slug',block_page->>'title',block_page->'blocks',(block_page->>'order')::integer)
      on conflict(site_id,locale,slug) do update set title=excluded.title,blocks=excluded.blocks,"order"=excluded."order"
      where (pages.title,pages.blocks,pages."order") is distinct from (excluded.title,excluded.blocks,excluded."order");
    end loop;
    if entry->>'industry'='shop' then
      insert into public.shop_catalogs(site_id,workspace_id,products,categories)
        values(tenant.id,workspace,entry->'products',entry->'categories')
      on conflict(site_id) do update set products=excluded.products,categories=excluded.categories,revision=shop_catalogs.revision+1
      where (shop_catalogs.products,shop_catalogs.categories) is distinct from (excluded.products,excluded.categories);
    end if;
    next_snapshot:=jsonb_build_object('theme',entry->'theme','logoPath',entry->>'logoPath','pages',
      (select jsonb_agg(to_jsonb(p) order by p."order",p.id) from public.pages p where p.site_id=tenant.id));
    select snapshot into current_snapshot from public.site_versions where site_id=tenant.id order by created_at desc,id desc limit 1;
    if next_snapshot is distinct from current_snapshot then
      insert into public.site_versions(workspace_id,site_id,snapshot) values(workspace,tenant.id,next_snapshot);
      update public.sites set published_at=now(),status='live' where id=tenant.id;
    elsif tenant.status<>'live' then
      update public.sites set status='live' where id=tenant.id;
    end if;
    total:=total+1;
  end loop;
  return total;
end
$$;
revoke execute on function public.seed_live_examples(jsonb) from public,anon,authenticated;
grant execute on function public.seed_live_examples(jsonb) to service_role;

create or replace function public.resolve_public_tenant(hostname text, label text default null)
returns jsonb language sql stable security definer set search_path=''
as $$
  select jsonb_build_object('site',s.id,'version',v.id,'status',s.status,'example',w.is_example,
    'geo',coalesce(p.limits->'geo'='true'::jsonb,false),
    'badge',coalesce(p.limits->'powered_by'='true'::jsonb,false))
  from public.sites s join public.workspaces w on w.id=s.workspace_id
  left join lateral (
    select id from public.site_versions where site_id=s.id order by created_at desc,id desc limit 1
  ) v on s.status='live'
  left join lateral (
    select plan_id from public.subscriptions where site_id=s.id
      and status in ('active','unpaid','suspended') order by created_at desc,id desc limit 1
  ) sub on true
  left join public.plans p on p.id=sub.plan_id
  where s.status in ('live','suspended')
    and (case when label is not null then s.subdomain=label else lower(s.custom_domain)=hostname end)
    and (s.status='suspended' or v.id is not null)
$$;

