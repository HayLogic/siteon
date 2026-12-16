alter table public.sites add column logo_path text;

create function public.save_editor_logo(tenant uuid, expected_path text, new_path text)
returns void language plpgsql security definer set search_path='' as $$
declare selected public.sites%rowtype;
begin
  select * into strict selected from public.sites where id=tenant for update;
  if not private.is_team() and private.cabinet_role(selected.workspace_id) is distinct from 'owner' then
    raise insufficient_privilege;
  end if;
  if selected.logo_path is distinct from expected_path then
    raise exception 'Stale logo' using errcode='40001';
  end if;
  if new_path is not null and (split_part(new_path,'/',1)<>selected.workspace_id::text or not exists(
    select 1 from storage.objects where bucket_id='tenant-public' and name=new_path
      and metadata->>'mimetype'='image/webp' and (metadata->>'size')::bigint between 1 and 1048576
  )) then raise invalid_parameter_value; end if;
  if selected.logo_path is distinct from new_path then
    update public.sites set logo_path=new_path where id=tenant;
  end if;
end
$$;
revoke execute on function public.save_editor_logo(uuid,text,text) from public,anon;
grant execute on function public.save_editor_logo(uuid,text,text) to authenticated;

-- Convert old weekday rows when migrating drafts or restoring older snapshots.
create function private.editor_hours_text(blocks jsonb) returns jsonb
language sql immutable set search_path='' as $$
  select coalesce(jsonb_agg(
    case when b->>'type' in ('contact','contacts') and jsonb_typeof(b#>'{content,hours}')='array'
      then jsonb_set(b,'{content,hours}',to_jsonb(coalesce((
        select string_agg(d.label||'՝ '||(h->>'from')||'–'||(h->>'to'), E'\n' order by d.position)
        from jsonb_array_elements(b#>'{content,hours}') h
        join (values ('mon','Երկուշաբթի',1),('tue','Երեքշաբթի',2),('wed','Չորեքշաբթի',3),
          ('thu','Հինգշաբթի',4),('fri','Ուրբաթ',5),('sat','Շաբաթ',6),('sun','Կիրակի',7)) d(day,label,position)
          on h->>'day'=d.day
        where coalesce(h->>'from','')<>'' and coalesce(h->>'to','')<>''
      ),'')))
      else b end order by n),'[]'::jsonb)
  from jsonb_array_elements(blocks) with ordinality x(b,n)
$$;
revoke execute on function private.editor_hours_text(jsonb) from public,anon,authenticated;

update public.pages
set blocks=private.editor_hours_text(blocks),revision=revision+1
where blocks is distinct from private.editor_hours_text(blocks);

create or replace function private.editor_fields(kind text) returns jsonb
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
    when 'contacts' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"text","type":"textarea","label":"Նկարագրություն"},{"key":"address","type":"text","label":"Հասցե"},{"key":"phone","type":"phone","label":"Հեռախոս"},{"key":"email","type":"email","label":"Էլ․ փոստ"},{"key":"whatsapp","type":"toggle","label":"WhatsApp"},{"key":"viber","type":"toggle","label":"Viber"},{"key":"telegram","type":"text","label":"Telegram-ի օգտանուն"},{"key":"hours","type":"textarea","label":"Աշխատանքային ժամեր"}]'
    when 'footer' then '[{"key":"text","type":"textarea","label":"Ստորագրի տեքստ"}]'
    else null end::jsonb
$$;

update public.templates t set blocks_schema=(
  select jsonb_agg(case when b->>'type'='contacts' then jsonb_set(b,'{fields}',(
    select jsonb_agg(case when field->>'key'='hours'
      then '{"key":"hours","type":"textarea","label":"Աշխատանքային ժամեր"}'::jsonb else field end order by f)
    from jsonb_array_elements(b->'fields') with ordinality fields(field,f)
  )) else b end order by n)
  from jsonb_array_elements(t.blocks_schema) with ordinality as blocks(b,n)
) where exists(select 1 from jsonb_array_elements(t.blocks_schema) b where b->>'type'='contacts');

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

create or replace function public.read_public_tenant(tenant uuid, revision uuid)
returns jsonb language sql stable security definer set search_path=''
as $$
  select jsonb_build_object('id',s.id,'workspaceId',s.workspace_id,'name',s.name,
    'subdomain',s.subdomain,'customDomain',s.custom_domain,'industry',t.industry,
    'theme',v.snapshot->'theme','logoPath',v.snapshot->'logoPath','publishedAt',v.created_at,'test',w.is_test,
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

create or replace function public.restore_site_version(site uuid, version uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare selected public.sites%rowtype; saved jsonb;
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  select * into strict selected from public.sites where id = site for update;
  select snapshot into strict saved from public.site_versions where site_id = site and id = version;

  update public.sites set theme = saved->'theme', logo_path = saved->>'logoPath' where id = site;
  delete from public.pages existing where existing.site_id = site and not exists (
    select 1 from jsonb_array_elements(saved->'pages') p where (p->>'id')::uuid = existing.id
  );
  insert into public.pages (id,workspace_id,site_id,slug,title,seo,blocks,"order",locale,revision)
  select id,selected.workspace_id,site,slug,title,seo,private.editor_hours_text(blocks),"order",locale,revision+1
  from jsonb_to_recordset(saved->'pages') as p(
    id uuid, slug text, title text, seo jsonb, blocks jsonb, "order" integer, locale text, revision integer
  )
  on conflict (id) do update set slug = excluded.slug, title = excluded.title, seo = excluded.seo,
    blocks = excluded.blocks, "order" = excluded."order", locale = excluded.locale, revision = pages.revision+1;
end;
$$;
