create function private.editor_fields(kind text) returns jsonb
language sql immutable set search_path='' as $$
  select case kind
    when 'hero' then '[{"key":"title","type":"text","label":"Վերնագիր","required":true},{"key":"text","type":"textarea","label":"Տեքստ"},{"key":"cta","type":"text","label":"Կոճակի տեքստ"},{"key":"image","type":"image","label":"Ֆոնային լուսանկար"}]'
    when 'services' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"text","type":"textarea","label":"Նկարագրություն"},{"key":"items","type":"repeatable","label":"Ծառայություններ","fields":[{"key":"name","type":"text","label":"Անուն","required":true},{"key":"price","type":"price","label":"Գին (֏)"},{"key":"duration","type":"text","label":"Տևողություն"},{"key":"description","type":"textarea","label":"Կարճ նկարագրություն"}]}]'
    when 'about' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"text","type":"textarea","label":"Մեր մասին","rich":true},{"key":"image","type":"image","label":"Լուսանկար"}]'
    when 'gallery' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"items","type":"image_list","label":"Լուսանկարներ"}]'
    when 'testimonials' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"items","type":"repeatable","label":"Կարծիքներ","fields":[{"key":"name","type":"text","label":"Հեղինակ","required":true},{"key":"quote","type":"textarea","label":"Կարծիք","required":true},{"key":"source","type":"url","label":"Աղբյուրի հղում","required":true},{"key":"verified","type":"toggle","label":"Հաստատված իրական կարծիք"}]}]'
    when 'faq' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"items","type":"repeatable","label":"Հարցեր","fields":[{"key":"question","type":"text","label":"Հարց","required":true},{"key":"answer","type":"textarea","label":"Պատասխան","required":true}]}]'
    when 'map' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"address","type":"text","label":"Հասցե"}]'
    when 'booking' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"text","type":"textarea","label":"Հայտի նկարագրություն"}]'
    when 'contacts' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"text","type":"textarea","label":"Նկարագրություն"},{"key":"address","type":"text","label":"Հասցե"},{"key":"phone","type":"phone","label":"Հեռախոս"},{"key":"email","type":"email","label":"Էլ․ փոստ"},{"key":"whatsapp","type":"toggle","label":"WhatsApp"},{"key":"viber","type":"toggle","label":"Viber"},{"key":"telegram","type":"text","label":"Telegram-ի օգտանուն"},{"key":"hours","type":"repeatable","variant":"week","label":"Աշխատանքային ժամեր","fields":[{"key":"day","type":"text","label":"Օր","required":true},{"key":"from","type":"time","label":"Բացման ժամ"},{"key":"to","type":"time","label":"Փակման ժամ"}]}]'
    when 'footer' then '[{"key":"text","type":"textarea","label":"Ստորագրի տեքստ"}]'
    else null end::jsonb
$$;

update public.templates t set blocks_schema=(
  select jsonb_agg(jsonb_set(b,'{fields}',private.editor_fields(b->>'type')) order by n)
  from jsonb_array_elements(t.blocks_schema) with ordinality as blocks(b,n)
) where jsonb_array_length(t.blocks_schema)>0;

create function private.editor_has_placeholder(value jsonb) returns boolean
language sql immutable set search_path='' as $$
  select exists(select 1 from jsonb_path_query(value,'strict $.** ? (@.type() == "string")') s
    where (s #>> '{}') ~ '\[[^\[\]\r\n]+\]')
$$;

create function private.validate_editor_fields(definition jsonb, content jsonb, workspace uuid) returns boolean
language plpgsql stable set search_path='' as $$
declare field jsonb; value jsonb; item jsonb; kind text; field_key text; txt text;
begin
  if jsonb_typeof(content) is distinct from 'object' or definition is null then return false; end if;
  if exists(select 1 from jsonb_object_keys(content) k where not exists(
    select 1 from jsonb_array_elements(definition) d where d->>'key'=k
  )) then return false; end if;
  for field in select * from jsonb_array_elements(definition) loop
    field_key:=field->>'key'; kind:=field->>'type'; value:=content->field_key;
    if value is null or value='null' then
      if field->'required'='true'::jsonb then return false; end if;
      continue;
    end if;
    if kind='toggle' then
      if jsonb_typeof(value)<>'boolean' then return false; end if;
    elsif kind in ('repeatable','image_list') then
      -- Pre-form versions used a single working-hours line.
      if field_key='hours' and jsonb_typeof(value)='string' and length(value #>> '{}')<=1000 then continue; end if;
      if jsonb_typeof(value)<>'array' then return false; end if;
      if jsonb_array_length(value)>40 then return false; end if;
      for item in select * from jsonb_array_elements(value) loop
        if kind='repeatable' then
          if not private.validate_editor_fields(field->'fields',item,workspace) then return false; end if;
          if field->>'variant'='week' and ((item->>'day') not in ('mon','tue','wed','thu','fri','sat','sun') or
            (coalesce(item->>'from','')='')<>(coalesce(item->>'to','')='')) then return false; end if;
        elsif not private.validate_editor_fields('[{"key":"asset","type":"image","label":"Image","required":true}]',jsonb_build_object('asset',item),workspace) then return false;
        end if;
      end loop;
      if field->>'variant'='week' and (select count(distinct row->>'day') from jsonb_array_elements(value) row)<>jsonb_array_length(value) then return false; end if;
    elsif kind='image' then
      if jsonb_typeof(value)<>'object' or jsonb_typeof(value->'alt') is distinct from 'string' or
        length(value->>'alt')>160 or split_part(coalesce(value->>'path',''),'/',1)<>workspace::text or
        not exists(select 1 from storage.objects where bucket_id='tenant-public' and name=value->>'path')
        then return false; end if;
    else
      if jsonb_typeof(value)<>'string' then return false; end if;
      txt:=btrim(value #>> '{}');
      if length(txt)>(case when kind='textarea' then 4000 else 250 end) or
        (txt='' and field->'required'='true'::jsonb) then return false; end if;
      if txt='' or (kind<>'time' and txt ~ '^\[[^\[\]\r\n]+\]$') then continue; end if;
      if kind='phone' and regexp_replace(txt,'[ ()-]','','g') !~ '^\+?[0-9]{7,15}$' then return false; end if;
      if kind='email' and txt !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then return false; end if;
      if kind='url' and txt !~ '^https?://[A-Za-z0-9]([^[:space:]]*)$' then return false; end if;
      if kind='time' and txt !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then return false; end if;
      if kind='price' and txt !~ '^[0-9][0-9 ,]*(\.[0-9]{1,2})?( ?֏)?$' then return false; end if;
      if field_key='telegram' and txt !~ '^@?[A-Za-z][A-Za-z0-9_]{4,31}$' then return false; end if;
    end if;
  end loop;
  return true;
end
$$;

create function public.save_editor_draft(tenant uuid, draft uuid, expected_revision integer, blocks jsonb, emergency boolean default false)
returns integer language plpgsql security definer set search_path=''
as $$
declare current_page public.pages%rowtype; w uuid; team boolean := private.is_team(); block jsonb;
begin
  select workspace_id into w from public.sites where id=tenant for update;
  if not team and private.cabinet_role(w) is distinct from 'owner' then raise insufficient_privilege; end if;
  if emergency and (not team or private.team_role()<>'superadmin') then raise insufficient_privilege; end if;
  select * into strict current_page from public.pages where id=draft and site_id=tenant;
  if current_page.revision<>expected_revision then raise exception 'Stale draft' using errcode='40001'; end if;
  if jsonb_typeof(blocks) is distinct from 'array' or pg_column_size(blocks)>150000 then raise invalid_parameter_value; end if;
  if jsonb_array_length(blocks)>100 or
     (select count(distinct b->>'id') from jsonb_array_elements(blocks) b)<>jsonb_array_length(blocks)
    then raise invalid_parameter_value; end if;
  if not team and (select jsonb_agg(b-'content' order by n) from jsonb_array_elements(blocks) with ordinality x(b,n))
    is distinct from (select jsonb_agg(b-'content' order by n) from jsonb_array_elements(current_page.blocks) with ordinality x(b,n))
    then raise insufficient_privilege; end if;
  for block in select * from jsonb_array_elements(blocks) loop
    if jsonb_typeof(block->'enabled') is distinct from 'boolean' or
      not private.validate_editor_fields(private.editor_fields(case when block->>'type'='contact' then 'contacts' else block->>'type' end),
        block->'content',w)
      then raise exception 'Invalid block fields' using errcode='22023'; end if;
  end loop;
  update public.pages set blocks=save_editor_draft.blocks,revision=current_page.revision+1 where id=draft;
  return current_page.revision+1;
end
$$;

-- Legacy RPCs delegate to the same validator so they cannot bypass form rules.
create or replace function public.save_site_page(site uuid,page uuid,expected_revision integer,content jsonb)
returns void language plpgsql security definer set search_path=''
as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  perform public.save_editor_draft(site,page,expected_revision,content);
end
$$;
create or replace function public.cabinet_save_block(tenant uuid,draft uuid,revision integer,block_id text,fields jsonb)
returns void language plpgsql security definer set search_path=''
as $$
declare old jsonb; content jsonb;
begin
  select p.blocks into strict old from public.pages p where p.id=draft and p.site_id=tenant;
  if not exists(select 1 from jsonb_array_elements(old) b where b->>'id'=block_id) then raise invalid_parameter_value; end if;
  select jsonb_agg(case when b->>'id'=block_id then jsonb_set(b,'{content}',(b->'content')||fields) else b end order by n)
  into content from jsonb_array_elements(old) with ordinality x(b,n);
  perform public.save_editor_draft(tenant,draft,revision,content);
end
$$;

revoke execute on function private.editor_fields(text),private.editor_has_placeholder(jsonb),
  private.validate_editor_fields(jsonb,jsonb,uuid) from public,anon,authenticated;
revoke execute on function public.save_editor_draft(uuid,uuid,integer,jsonb,boolean) from public,anon;
grant execute on function public.save_editor_draft(uuid,uuid,integer,jsonb,boolean) to authenticated;
create or replace function private.publish_snapshot(site uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare selected public.sites%rowtype; version uuid;
begin
  select * into strict selected from public.sites where id = site for update;
  if selected.status = 'suspended' then
    raise exception 'Suspended site' using errcode = '22023';
  end if;
  if exists(select 1 from public.pages p cross join lateral jsonb_array_elements(p.blocks) b
    where p.site_id=site and private.editor_has_placeholder(b->'content')) then
    raise exception 'Unreplaced placeholders' using errcode='PT422';
  end if;
  insert into public.site_versions (workspace_id,site_id,created_by,snapshot)
  values (selected.workspace_id,site,auth.uid(),
    jsonb_build_object('theme',selected.theme,'pages',coalesce((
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
  insert into public.pages (workspace_id,site_id,slug,title,blocks) values (client,site,'',btrim(title),draft_blocks);
  return site;
end;
$$;

create or replace function public.cabinet_reserve_photo(tenant uuid, bytes integer)
returns text language plpgsql security definer set search_path=''
as $$
declare w uuid; path text; quota bigint; used bigint;
begin
  select workspace_id into w from public.sites where id=tenant;
  if not private.is_team() and private.cabinet_role(w) is distinct from 'owner' then raise insufficient_privilege; end if;
  if bytes is null or bytes<1 or bytes>1048576 then raise invalid_parameter_value; end if;
  perform 1 from public.workspaces where id=w for update;
  quota:=coalesce(((private.cabinet_plan(w,tenant)).limits->>'storage_mb')::bigint,
    case when private.is_team() then (select (limits->>'storage_mb')::bigint from public.plans where code='start') end,0)*1048576;
  select coalesce(sum((metadata->>'size')::bigint),0) into used from storage.objects
    where bucket_id='tenant-public' and (storage.foldername(name))[1]=w::text;
  delete from private.cabinet_uploads where workspace_id=w and reserved_at<now()-interval '10 minutes';
  used:=used+coalesce((select sum(u.bytes) from private.cabinet_uploads u where u.workspace_id=w
    and not exists(select 1 from storage.objects where bucket_id='tenant-public' and name=u.path)),0);
  if used+bytes>quota then raise exception 'Storage quota reached' using errcode='PT429'; end if;
  path:=w::text||'/'||gen_random_uuid()||'.webp';
  insert into private.cabinet_uploads(path,workspace_id,bytes) values(path,w,bytes);
  insert into public.audit_log(workspace_id,actor_id,action,entity,entity_id,after)
  values(w,auth.uid(),'reserve_photo','tenant_media',path,jsonb_build_object('bytes',bytes));
  return path;
end
$$;
