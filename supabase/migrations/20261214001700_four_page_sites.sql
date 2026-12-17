update public.plans set limits=jsonb_set(limits,'{pages}','4') where code='start';

create function private.tenant_block_page(kind text) returns text
language sql immutable set search_path='' as $$
  select case when kind in ('services','faq') then 'services'
    when kind in ('about','testimonials') then 'about'
    when kind in ('booking','contacts','contact','map') then 'contact' else '' end
$$;

create function private.share_tenant_address(blocks jsonb) returns jsonb
language sql immutable set search_path='' as $$
  with sections as (
    select block,n from jsonb_array_elements(blocks) with ordinality x(block,n)
  ), contact as (
    select n,nullif(btrim(block#>>'{content,address}'),'') address from sections
    where block->>'type' in ('contact','contacts') order by n limit 1
  ), choice as (
    select n,coalesce(address,(select nullif(btrim(block#>>'{content,address}'),'') from sections
      where block->>'type'='map' and nullif(btrim(block#>>'{content,address}'),'') is not null
      order by n limit 1)) address from contact
  )
  select coalesce(jsonb_agg(case
    when sections.n=choice.n and choice.address is not null
      then jsonb_set(block,'{content,address}',to_jsonb(choice.address))
    when block->>'type'='map' and (btrim(block#>>'{content,address}')=choice.address
      or btrim(block#>>'{content,address}')='')
      then block #- '{content,address}'
    else block end order by sections.n),'[]'::jsonb)
  from sections left join choice on true
$$;

-- Keep existing pages, metadata, IDs and every block. Move home sections into the
-- relevant page and namespace moved IDs only when they collide.
create function private.split_tenant_pages(tenant uuid, input_pages jsonb) returns jsonb
language sql immutable set search_path='' as $$
  with existing as (
    select jsonb_build_object(
      'id',md5(tenant::text||':'||coalesce(p->>'locale','hy')||':'||(p->>'slug'))::uuid,
      'locale','hy','order',0,'seo','{}'::jsonb,'revision',0,'blocks','[]'::jsonb
    )||p p,coalesce(p->>'locale','hy') locale,p->>'slug' slug
    from jsonb_array_elements(input_pages) p
  ), homes as (
    select p,locale from existing where slug=''
  ), destinations(slug,title,position) as (values
    ('','Գլխավոր',0),('services','Մեր ծառայությունները',1),('about','Մեր մասին',2),('contact','Կապ մեզ հետ',3)
  ), pages as (
    select home.locale,d.slug,d.position,
      coalesce(e.p, jsonb_build_object('id',md5(tenant::text||':'||home.locale||':'||d.slug)::uuid,
        'slug',d.slug,'title',d.title,'locale',home.locale,'order',d.position,'revision',0,'seo','{}'::jsonb,'blocks','[]'::jsonb)) p,
      home.p->'blocks' source
    from homes home cross join destinations d left join existing e on e.locale=home.locale and e.slug=d.slug
  ), result as (
    select locale,position,case
      when slug='' then jsonb_set(p,'{blocks}',coalesce((
        select jsonb_agg(b order by n) from jsonb_array_elements(source) with ordinality as x(b,n)
        where private.tenant_block_page(b->>'type')=''
      ),'[]'::jsonb))
      else jsonb_set(p,'{blocks}',coalesce(p->'blocks','[]'::jsonb)||coalesce((
        select jsonb_agg(case when exists(
          select 1 from jsonb_array_elements(p->'blocks') old where old->>'id'=b->>'id'
        ) then jsonb_set(b,'{id}',to_jsonb('migrated-'||md5(b::text||n::text))) else b end order by n)
        from jsonb_array_elements(source) with ordinality as x(b,n)
        where private.tenant_block_page(b->>'type')=slug
      ),'[]'::jsonb))
    end item from pages
    union all
    select e.locale,coalesce((e.p->>'order')::integer,0),e.p
    from existing e where not exists(select 1 from pages p where p.locale=e.locale and p.slug=e.slug)
  ), populated as (select locale,position,jsonb_set(item,'{blocks}',coalesce(item->'blocks','[]'::jsonb)||coalesce((
      select jsonb_agg(jsonb_build_object('id','default-'||kind,'type',kind,'enabled',true,'content','{}'::jsonb) order by n)
      from unnest(case item->>'slug' when '' then array['gallery'] when 'services' then array['services','faq']
        when 'about' then array['about'] when 'contact' then array['booking','contacts','map'] else array[]::text[] end)
        with ordinality req(kind,n)
      where exists(select 1 from homes h where h.locale=result.locale) and not exists(select 1 from jsonb_array_elements(item->'blocks') b
        where (case b->>'type' when 'contact' then 'contacts' else b->>'type' end)=kind)
    ), '[]'::jsonb)) item from result)
  select coalesce(jsonb_agg(case when item->>'slug'='contact'
    then jsonb_set(item,'{blocks}',private.share_tenant_address(item->'blocks')) else item end
    order by locale,position,item->>'slug'),'[]'::jsonb) from populated
$$;

-- A legacy map address remains in the block so an existing distinct address
-- is recoverable. The contact section supplies the canonical address.
with rewritten as (
  select site_id,workspace_id,private.split_tenant_pages(site_id,jsonb_agg(to_jsonb(p))) pages
  from public.pages p group by site_id,workspace_id
)
insert into public.pages(id,site_id,workspace_id,slug,title,seo,blocks,"order",locale,revision)
select x.id,r.site_id,r.workspace_id,x.slug,x.title,x.seo,x.blocks,x."order",x.locale,x.revision
from rewritten r cross join lateral jsonb_to_recordset(r.pages) x(
  id uuid,slug text,title text,seo jsonb,blocks jsonb,"order" integer,locale text,revision integer)
on conflict(id) do update set blocks=excluded.blocks,revision=pages.revision+1
where pages.blocks is distinct from excluded.blocks;

update public.site_versions v
set snapshot=jsonb_set(snapshot,'{pages}',private.split_tenant_pages(site_id,snapshot->'pages'))
where jsonb_typeof(snapshot->'pages')='array' and (
  select bool_or(p->>'slug'='') from jsonb_array_elements(snapshot->'pages') p
);

-- Some published demo sites predate draft rows. Recover their last published content.
insert into public.pages(id,workspace_id,site_id,slug,title,seo,blocks,"order",locale,revision)
select p.id,s.workspace_id,s.id,p.slug,coalesce(p.title,s.name),p.seo,
  coalesce((select jsonb_agg(b-'fields' order by n) from jsonb_array_elements(p.blocks) with ordinality x(b,n)),'[]'::jsonb),
  p."order",p.locale,p.revision
from public.sites s join lateral (
  select snapshot from public.site_versions where site_id=s.id order by created_at desc,id desc limit 1
) v on true cross join lateral jsonb_to_recordset(v.snapshot->'pages') p(
  id uuid,slug text,title text,seo jsonb,blocks jsonb,"order" integer,locale text,revision integer)
where not exists(select 1 from public.pages existing where existing.site_id=s.id)
  and p.id is not null;

revoke execute on function private.tenant_block_page(text),private.share_tenant_address(jsonb),private.split_tenant_pages(uuid,jsonb) from public,anon,authenticated;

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
  select x.id,client,site,x.slug,x.title,x.blocks,x."order"
  from jsonb_to_recordset(private.split_tenant_pages(site,jsonb_build_array(jsonb_build_object(
    'id',gen_random_uuid(),'slug','','title',btrim(title),'blocks',draft_blocks,'order',0
  )))) x(id uuid,slug text,title text,blocks jsonb,"order" integer);
  return site;
end;
$$;

create or replace function private.editor_fields(kind text) returns jsonb
language sql immutable set search_path='' as $$
  select case kind
    when 'hero' then '[{"key":"title","type":"text","label":"Վերնագիր","required":true},{"key":"text","type":"textarea","label":"Տեքստ"},{"key":"cta","type":"text","label":"Կոճակի տեքստ"},{"key":"image","type":"image","label":"Ֆոնային լուսանկար"}]'
    when 'services' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"text","type":"textarea","label":"Նկարագրություն"},{"key":"items","type":"repeatable","label":"Ծառայություններ","fields":[{"key":"name","type":"text","label":"Անուն","required":true},{"key":"price","type":"price","label":"Գին (֏)"},{"key":"duration","type":"text","label":"Տևողություն"},{"key":"description","type":"textarea","label":"Կարճ նկարագրություն"},{"key":"image","type":"image","label":"Լուսանկար"}]}]'
    when 'about' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"text","type":"textarea","label":"Մեր մասին","rich":true},{"key":"image","type":"image","label":"Լուսանկար"},{"key":"photos","type":"image_list","label":"Լուսանկարներ"},{"key":"highlights","type":"repeatable","label":"Կարևոր փաստեր","fields":[{"key":"title","type":"text","label":"Վերնագիր","required":true},{"key":"text","type":"textarea","label":"Նկարագրություն"}]},{"key":"team","type":"repeatable","label":"Թիմ","fields":[{"key":"name","type":"text","label":"Անուն","required":true},{"key":"role","type":"text","label":"Դեր","required":true},{"key":"image","type":"image","label":"Լուսանկար"},{"key":"verified","type":"toggle","label":"Հաստատված իրական անձ"}]}]'
    when 'gallery' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"items","type":"image_list","label":"Լուսանկարներ"}]'
    when 'testimonials' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"items","type":"repeatable","label":"Կարծիքներ","fields":[{"key":"name","type":"text","label":"Հեղինակ","required":true},{"key":"quote","type":"textarea","label":"Կարծիք","required":true},{"key":"source","type":"url","label":"Աղբյուրի հղում","required":true},{"key":"verified","type":"toggle","label":"Հաստատված իրական կարծիք"}]}]'
    when 'faq' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"items","type":"repeatable","label":"Հարցեր","fields":[{"key":"question","type":"text","label":"Հարց","required":true},{"key":"answer","type":"textarea","label":"Պատասխան","required":true}]}]'
    when 'map' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"address","type":"text","label":"Հասցե"}]'
    when 'booking' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"text","type":"textarea","label":"Հայտի նկարագրություն"}]'
    when 'contacts' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"text","type":"textarea","label":"Նկարագրություն"},{"key":"address","type":"text","label":"Հասցե"},{"key":"phone","type":"phone","label":"Հեռախոս"},{"key":"email","type":"email","label":"Էլ․ փոստ"},{"key":"whatsapp","type":"toggle","label":"WhatsApp"},{"key":"viber","type":"toggle","label":"Viber"},{"key":"telegram","type":"text","label":"Telegram-ի օգտանուն"},{"key":"hours","type":"textarea","label":"Աշխատանքային ժամեր"}]'
    when 'footer' then '[{"key":"text","type":"textarea","label":"Ստորագրի տեքստ"}]'
    else null end::jsonb
$$;

update public.templates t set blocks_schema=(
  select jsonb_agg(case when b->>'type' in ('services','about')
    then jsonb_set(
      case when b->>'type'='services' and jsonb_array_length(b#>'{content,items}')=1
        then jsonb_set(b,'{content,items}',(b#>'{content,items}')||
          '[{"name":"[Երկրորդ ծառայություն]","price":"[Նշեք գինը]"},{"name":"[Երրորդ ծառայություն]","price":"[Նշեք գինը]"}]'::jsonb)
        else b end,'{fields}',private.editor_fields(b->>'type')) else b end order by n)
  from jsonb_array_elements(t.blocks_schema) with ordinality as x(b,n)
) where jsonb_array_length(t.blocks_schema)>0;

create function public.save_editor_pages(tenant uuid, drafts jsonb, emergency boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare item jsonb; metadata jsonb; result jsonb:='{}'; page_id uuid; next_revision integer;
begin
  if jsonb_typeof(drafts) is distinct from 'array' or jsonb_array_length(drafts)>30 then raise invalid_parameter_value; end if;
  for item in select * from jsonb_array_elements(drafts) loop
    if coalesce(item->>'revision','') !~ '^[0-9]+$' then raise invalid_parameter_value; end if;
    page_id:=(item->>'id')::uuid;
    metadata:=item->'seo';
    if jsonb_typeof(metadata) is distinct from 'object'
      or exists(select 1 from jsonb_each(metadata) e where e.key in ('title','description') and jsonb_typeof(e.value)<>'string')
      or length(coalesce(metadata->>'title',''))>120 or length(coalesce(metadata->>'description',''))>200
      then raise invalid_parameter_value; end if;
    next_revision:=public.save_editor_draft(tenant,page_id,(item->>'revision')::integer,item->'blocks',emergency);
    update public.pages set seo=(seo-'title'-'description')||jsonb_strip_nulls(jsonb_build_object(
      'title',nullif(btrim(metadata->>'title'),''),'description',nullif(btrim(metadata->>'description'),'')
    )) where id=page_id;
    result:=result||jsonb_build_object(page_id::text,next_revision);
  end loop;
  return result;
end
$$;
revoke execute on function public.save_editor_pages(uuid,jsonb,boolean) from public,anon;
grant execute on function public.save_editor_pages(uuid,jsonb,boolean) to authenticated;

create or replace function private.publish_snapshot(site uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare selected public.sites%rowtype; version uuid;
begin
  select * into strict selected from public.sites where id = site for update;
  if selected.status = 'suspended' then
    raise exception 'Suspended site' using errcode = '22023';
  end if;
  if exists(select 1 from public.pages p where p.site_id=site and (
    private.editor_has_placeholder(p.seo) or exists(select 1 from jsonb_array_elements(p.blocks) b
      where private.editor_has_placeholder(b->'content')))) then
    raise exception 'Unreplaced placeholders' using errcode='PT422';
  end if;
  insert into public.site_versions (workspace_id,site_id,created_by,snapshot)
  values (selected.workspace_id,site,auth.uid(),
    jsonb_build_object('theme',selected.theme,'logoPath',selected.logo_path,'pages',coalesce((
      select jsonb_agg(to_jsonb(p) order by p."order",p.id) from public.pages p where p.site_id = site
    ),'[]'::jsonb)))
  returning id into version;
  update public.sites set status = 'live', published_at = now() where id = site;
  delete from public.site_versions where id in (
    select id from public.site_versions where site_id = site
    order by created_at desc, id desc offset 10
  );
  return version;
end;
$$;
