insert into public.templates(name,industry,theme_defaults,blocks_schema)
select 'Խանութ','shop',jsonb_build_object('key','shop'),
  (select jsonb_agg(b || jsonb_build_object('content',
    case b->>'type'
      when 'hero' then '{"title":"Մեր խանութը","cta":"Դիտել ապրանքները"}'
      when 'about' then '{"title":"Մեր մասին"}'
      when 'booking' then '{"title":"Առաքում և վերցնում","bandTitle":"Ընտրեք ձեզ դուր եկածը"}'
      else '{}' end::jsonb) order by n)
    from jsonb_array_elements(t.blocks_schema) with ordinality x(b,n)
    where b->>'type' in ('hero','about','booking','contacts','map','footer'))
from public.templates t where t.industry='beauty';

update public.plans set limits=limits||'{"shop_products":50}'::jsonb where code='start';

create or replace function public.create_client_site(client uuid, template uuid, title text, slug text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  selected public.templates%rowtype;
  site uuid;
  draft_blocks jsonb;
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  if title is null or length(btrim(title)) not between 1 and 120 then
    raise exception 'Invalid title' using errcode = '22023';
  end if;
  select * into strict selected from public.templates where id = template;
  insert into public.sites (workspace_id,template_id,name,subdomain,theme)
  values (client,template,btrim(title),lower(btrim(slug)),selected.theme_defaults)
  returning id into site;

  draft_blocks := case when jsonb_array_length(selected.blocks_schema) > 0 then (select jsonb_agg(b-'fields' order by n) from jsonb_array_elements(selected.blocks_schema) with ordinality x(b,n))
  else jsonb_build_array(
    jsonb_build_object('id','hero','type','hero','enabled',true,
      'content',jsonb_build_object('title',btrim(title),'text','')),
    jsonb_build_object('id','services','type','services','enabled',true,
      'content',jsonb_build_object('title',case selected.industry
        when 'restaurant' then 'Մենյու' when 'education' then 'Դասընթացներ' else 'Ծառայություններ' end,'text','')),
    jsonb_build_object('id','contact','type','contact','enabled',true,
      'content',jsonb_build_object('title','Կապ','text',''))
  ) end;
  insert into public.pages (id,workspace_id,site_id,slug,title,blocks,"order")
  select x.id,client,site,
    case when selected.industry='shop' and x.slug='services' then 'shop' else x.slug end,
    case when selected.industry='shop' and x.slug='services' then 'Խանութ' else x.title end,
    case when selected.industry='shop' then coalesce((select jsonb_agg(b) from jsonb_array_elements(x.blocks) b
      where b->>'type' not in ('services','faq','gallery')), '[]'::jsonb) else x.blocks end,x."order"
  from jsonb_to_recordset(private.split_tenant_pages(site,jsonb_build_array(jsonb_build_object(
    'id',gen_random_uuid(),'slug','','title',btrim(title),'blocks',draft_blocks,'order',0
  )))) x(id uuid,slug text,title text,blocks jsonb,"order" integer);
  return site;
end;
$$;

create table public.shop_catalogs (
  site_id uuid primary key,
  workspace_id uuid not null,
  id uuid generated always as (site_id) stored,
  revision integer not null default 1,
  products jsonb not null,
  categories jsonb not null,
  foreign key(workspace_id,site_id) references public.sites(workspace_id,id) on delete cascade
);
alter table public.shop_catalogs enable row level security;
revoke all on public.shop_catalogs from anon,authenticated;
grant select on public.shop_catalogs to authenticated;
create policy shop_read on public.shop_catalogs for select to authenticated
  using (private.is_team() or private.is_member(workspace_id));
create trigger audit_shop_catalog after insert or update or delete on public.shop_catalogs
  for each row execute function private.record_change();

create function private.shop_limit(tenant uuid, workspace uuid) returns integer
language sql stable set search_path='' as $$
  select coalesce((coalesce(
    (select p.limits from public.subscriptions s join public.plans p on p.id=s.plan_id
     where s.site_id=tenant and s.status in ('pending','active','unpaid','suspended')
     order by s.created_at desc limit 1),
    (private.cabinet_plan(workspace,tenant)).limits,
    (select limits from public.plans where code='start')) ->>'shop_products')::integer,0)
$$;

create function public.shop_product_limit(tenant uuid) returns integer
language sql stable security definer set search_path='' as $$
  select private.shop_limit(s.id,s.workspace_id) from public.sites s
  join public.templates t on t.id=s.template_id
  where s.id=tenant and t.industry='shop' and (private.is_team() or private.cabinet_role(s.workspace_id)='owner')
$$;

create function public.save_shop_catalog(tenant uuid, expected integer, items jsonb, groups jsonb)
returns integer language plpgsql security definer set search_path='' as $$
declare w uuid; current_revision integer; item jsonb; cat jsonb; picture jsonb; option_list jsonb;
begin
  select s.workspace_id into w from public.sites s join public.templates t on t.id=s.template_id
    where s.id=tenant and t.industry='shop' for update of s;
  if w is null or not (private.is_team() or coalesce(private.cabinet_role(w)='owner',false)) then
    raise insufficient_privilege;
  end if;
  select revision into current_revision from public.shop_catalogs where site_id=tenant;
  if coalesce(current_revision,0) is distinct from expected then raise serialization_failure; end if;
  if jsonb_typeof(items) is distinct from 'array' or jsonb_typeof(groups) is distinct from 'array' then
    raise invalid_parameter_value;
  end if;
  if jsonb_array_length(items)>private.shop_limit(tenant,w) then
    raise exception 'Catalog limit' using errcode='PT429';
  end if;
  if jsonb_array_length(groups)>100 or pg_column_size(items)>1500000 then raise invalid_parameter_value; end if;
  for cat in select value from jsonb_array_elements(groups) loop
    if jsonb_typeof(cat) is distinct from 'object' or (cat-array['slug','name'])<>'{}'::jsonb
      or coalesce(cat->>'slug','') !~ '^[a-z0-9][a-z0-9-]{0,69}$'
      or length(btrim(coalesce(cat->>'name',''))) not between 1 and 100 then raise invalid_parameter_value; end if;
  end loop;
  if (select count(distinct g->>'slug') from jsonb_array_elements(groups) g)<>jsonb_array_length(groups)
    or (select count(distinct p->>'slug') from jsonb_array_elements(items) p)<>jsonb_array_length(items)
    then raise invalid_parameter_value; end if;
  for item in select value from jsonb_array_elements(items) loop
    if jsonb_typeof(item) is distinct from 'object'
      or (item-array['slug','name','category','short','description','price','oldPrice','status','featured','sizes','colors','photos'])<>'{}'::jsonb
      or coalesce(item->>'slug','') !~ '^[a-z0-9][a-z0-9-]{0,69}$'
      or coalesce(item->>'slug','') in ('category','cart','confirmation')
      or length(btrim(coalesce(item->>'name',''))) not between 1 and 120
      or length(coalesce(item->>'short',''))>300 or length(coalesce(item->>'description',''))>3000
      or coalesce(item->>'price','') !~ '^[0-9]{1,9}$'
      or coalesce(item->>'status','') not in ('available','preorder','soldout')
      or jsonb_typeof(item->'featured') is distinct from 'boolean'
      or (nullif(item->>'oldPrice','') is not null and coalesce(item->>'oldPrice','') !~ '^[0-9]{1,9}$')
      or (nullif(item->>'category','') is not null and not exists(
        select 1 from jsonb_array_elements(groups) g where g->>'slug'=item->>'category'))
      or jsonb_typeof(item->'photos') is distinct from 'array'
      then raise invalid_parameter_value; end if;
    if jsonb_array_length(item->'photos')>5 or nullif(item->>'oldPrice','')::int <= (item->>'price')::int then
      raise invalid_parameter_value;
    end if;
    for picture in select value from jsonb_array_elements(item->'photos') loop
      if jsonb_typeof(picture) is distinct from 'object' or (picture-array['path','alt'])<>'{}'::jsonb
        or split_part(coalesce(picture->>'path',''),'/',1)<>w::text or length(coalesce(picture->>'alt',''))>150
        or not exists(select 1 from storage.objects where bucket_id='tenant-public' and name=picture->>'path')
        then raise invalid_parameter_value; end if;
    end loop;
    foreach option_list in array array[item->'sizes',item->'colors'] loop
      if jsonb_typeof(option_list) is distinct from 'array' then raise invalid_parameter_value; end if;
      if jsonb_array_length(option_list)>20 or exists(select 1 from jsonb_array_elements(option_list) x
        where jsonb_typeof(x)<>'string' or length(btrim(x#>>'{}')) not between 1 and 50) then raise invalid_parameter_value; end if;
    end loop;
  end loop;
  insert into public.shop_catalogs(site_id,workspace_id,products,categories) values(tenant,w,items,groups)
  on conflict(site_id) do update set products=excluded.products,categories=excluded.categories,revision=shop_catalogs.revision+1
  returning revision into current_revision;
  return current_revision;
end
$$;

create function public.read_public_shop(tenant uuid, version uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('products',coalesce(c.products,'[]'),'categories',coalesce(c.categories,'[]'))
  from public.sites s join public.templates t on s.template_id=t.id
  left join public.shop_catalogs c on c.site_id=s.id
  where s.id=tenant and t.industry='shop' and s.workspace_id=private.live_tenant_workspace(tenant,version)
$$;

alter table public.leads drop constraint leads_source_check;
alter table public.leads add constraint leads_source_check check(source in ('form','call_click','whatsapp_click','manual','shop'));
alter table public.leads add column shop_status text check(shop_status in ('new','confirmed','shipped','paid','cancelled'));
create sequence private.shop_order_number;
create index shop_orders_fingerprint on public.leads(workspace_id,intake_fingerprint,created_at desc) where source='shop';
create unique index shop_order_request on public.leads((intake->>'site_id'),(intake->>'request_id')) where source='shop';


create function public.submit_shop_order(tenant uuid, version uuid, details jsonb, items jsonb, tracking jsonb, fingerprint text, request_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare w uuid; catalog jsonb; row_item jsonb; product jsonb; ordered jsonb:='[]'; qty integer; total bigint:=0;
  buyer text:=btrim(coalesce(details->>'name','')); telephone text:=regexp_replace(coalesce(details->>'phone',''),'[^+0-9]','','g');
  method text:=details->>'method'; address text:=btrim(coalesce(details->>'address',''));
  order_number text; lead uuid; previous jsonb;
begin
  select s.workspace_id,c.products into w,catalog from public.sites s join public.shop_catalogs c on c.site_id=s.id
    join public.templates t on t.id=s.template_id where s.id=tenant and t.industry='shop'
      and s.workspace_id=private.live_tenant_workspace(tenant,version) for share of s;
  if w is null or request_id is null or length(buyer) not between 1 and 120 or telephone !~ '^\+?[0-9]{7,15}$'
    or coalesce(method,'') not in ('delivery','pickup') or length(address)>300 or (method='delivery' and address='')
    or length(coalesce(details->>'comment',''))>1000 or details->'consent' is distinct from 'true'::jsonb
    or jsonb_typeof(items) is distinct from 'array' or jsonb_typeof(tracking) is distinct from 'object'
    or pg_column_size(tracking)>4096 or fingerprint is null
    then raise invalid_parameter_value; end if;
  if jsonb_array_length(items) not between 1 and 20 then raise invalid_parameter_value; end if;
  perform pg_advisory_xact_lock(hashtextextended('shop:request:'||tenant||':'||request_id,0));
  select intake into previous from public.leads l where workspace_id=w and source='shop'
    and intake->>'site_id'=tenant::text and intake->>'request_id'=request_id::text;
  if found then
    if not exists(select 1 from public.leads where workspace_id=w and source='shop'
       and intake->>'site_id'=tenant::text and intake->>'request_id'=request_id::text and phone=telephone)
      then raise invalid_parameter_value; end if;
    return jsonb_build_object('number',previous->>'number');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('shop:phone:'||tenant||':'||telephone,0));
  perform pg_advisory_xact_lock(hashtextextended('shop:ip:'||tenant||':'||fingerprint,0));
  if (select count(*) from public.leads where workspace_id=w and source='shop' and intake->>'site_id'=tenant::text
      and phone=telephone and created_at>now()-interval '1 hour')>=4 or
     (select count(*) from public.leads where workspace_id=w and source='shop' and intake->>'site_id'=tenant::text
      and intake_fingerprint=fingerprint and created_at>now()-interval '1 hour')>=20
  then raise exception 'Rate limit' using errcode='PT429'; end if;
  for row_item in select value from jsonb_array_elements(items) loop
    select v into product from jsonb_array_elements(catalog) v where v->>'slug'=row_item->>'slug';
    if product is null or product->>'status'='soldout' or product->>'price' is distinct from row_item->>'quotedPrice' or coalesce(row_item->>'qty','') !~ '^[1-9][0-9]?$'
      or (case when jsonb_array_length(product->'sizes')=0 then coalesce(row_item->>'size','')<>''
               else not ((product->'sizes')?coalesce(row_item->>'size','')) end)
      or (case when jsonb_array_length(product->'colors')=0 then coalesce(row_item->>'color','')<>''
               else not ((product->'colors')?coalesce(row_item->>'color','')) end)
      then raise invalid_parameter_value; end if;
    qty:=(row_item->>'qty')::int;
    total:=total+qty::bigint*(product->>'price')::int;
    ordered:=ordered||jsonb_build_array(jsonb_build_object('slug',product->>'slug','name',product->>'name',
      'qty',qty,'price',(product->>'price')::int,'size',row_item->>'size','color',row_item->>'color'));
  end loop;
  order_number:='SH-'||nextval('private.shop_order_number');
  insert into public.leads(workspace_id,name,phone,source,page,utm,stage_id,intake,intake_fingerprint,shop_status)
  values(w,buyer,telephone,'shop','/shop/cart',tracking,
    (select id from public.pipeline_stages where workspace_id=w order by "order" limit 1),
    jsonb_build_object('site_id',tenant,'request_id',request_id,'number',order_number,'items',ordered,'total',total,
      'method',method,'address',case when method='delivery' then address else '' end,'message',details->>'comment','consent_at',now()),
    fingerprint,'new') returning id into lead;
  insert into private.notification_jobs(kind,entity_id) values('shop_order',lead);
  insert into public.analytics_daily(workspace_id,site_id,date,leads) values(w,tenant,(now() at time zone 'Asia/Yerevan')::date,1)
  on conflict(site_id,date) do update set leads=analytics_daily.leads+1;
  return jsonb_build_object('number',order_number);
end
$$;

create function public.set_shop_order_status(workspace uuid, lead uuid, next_status text)
returns void language plpgsql security definer set search_path='' as $$
declare prior text;
begin
  if not (private.is_team() or coalesce(private.cabinet_role(workspace) in ('owner','staff'),false))
    then raise insufficient_privilege; end if;
  select shop_status into strict prior from public.leads where id=lead and workspace_id=workspace and source='shop' for update;
  if not coalesce((prior,next_status) in (('new','confirmed'),('confirmed','shipped'),('shipped','paid'))
    or (prior in ('new','confirmed','shipped') and next_status='cancelled'),false) then raise invalid_parameter_value; end if;
  update public.leads set shop_status=next_status where id=lead;
end
$$;

create function public.shop_notification(order_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('name',l.name,'phone',l.phone,'order',l.intake,'chat',d.chat_id)
  from public.leads l left join private.telegram_destinations d on d.workspace_id=l.workspace_id
  where l.id=order_id and l.source='shop'
$$;

revoke execute on function private.shop_limit(uuid,uuid),public.shop_product_limit(uuid),
  public.save_shop_catalog(uuid,integer,jsonb,jsonb),public.read_public_shop(uuid,uuid),
  public.submit_shop_order(uuid,uuid,jsonb,jsonb,jsonb,text,uuid),public.set_shop_order_status(uuid,uuid,text),
  public.shop_notification(uuid) from public,anon,authenticated;
grant execute on function public.read_public_shop(uuid,uuid) to anon,authenticated;
grant execute on function public.shop_product_limit(uuid),public.save_shop_catalog(uuid,integer,jsonb,jsonb),
  public.set_shop_order_status(uuid,uuid,text) to authenticated;
grant execute on function public.submit_shop_order(uuid,uuid,jsonb,jsonb,jsonb,text,uuid),public.shop_notification(uuid) to service_role;

create or replace function public.track_tenant_view(tenant uuid, revision uuid, slug text, locale text, fingerprint text)
returns void language plpgsql security definer set search_path='' as $$
declare workspace uuid:=private.live_tenant_workspace(tenant,revision);
  day_key date:=(statement_timestamp() at time zone 'Asia/Yerevan')::date;
  minute_key timestamptz:=date_trunc('minute',statement_timestamp());
  page_path text;
begin
  if workspace is null or fingerprint is null or fingerprint !~ '^[0-9a-f]{64}$'
    or not exists (
      select 1 from public.site_versions v cross join lateral jsonb_array_elements(v.snapshot->'pages') p
      where v.id=revision and p->>'slug'=slug and coalesce(p->>'locale','hy')=locale
    ) and not (locale='hy' and coalesce(
      slug in ('shop/cart','shop/confirmation') and public.read_public_shop(tenant,revision) is not null
      or exists(select 1 from jsonb_array_elements(public.read_public_shop(tenant,revision)->'products') p
        where slug='shop/'||(p->>'slug'))
      or exists(select 1 from jsonb_array_elements(public.read_public_shop(tenant,revision)->'categories') c
        where slug='shop/category/'||(c->>'slug')),false))
    then raise invalid_parameter_value; end if;

  -- The caller namespaces view fingerprints separately from contact clicks.
  insert into private.tenant_contact_limits(site_id,fingerprint,minute_start,clicks)
    values(tenant,fingerprint,minute_key,1)
  on conflict on constraint tenant_contact_limits_pkey do update
    set clicks=tenant_contact_limits.clicks+1 where tenant_contact_limits.clicks<20;
  if not found then raise exception 'Rate limit' using errcode='PT429'; end if;
  delete from private.tenant_contact_limits where minute_start<minute_key-interval '1 minute';

  page_path:='/'||(case when locale='hy' then '' else locale||case when slug='' then '' else '/' end end)||slug;
  insert into private.tenant_page_daily(site_id,day,path) values(tenant,day_key,page_path)
  on conflict(site_id,day,path) do update set visits=tenant_page_daily.visits+1;
  insert into public.analytics_daily(workspace_id,site_id,date,visits) values(workspace,tenant,day_key,1)
  on conflict(site_id,date) do update set visits=analytics_daily.visits+1;
end
$$;
