alter table public.pages add column revision integer not null default 0;

create function public.create_client_site(client uuid, template uuid, title text, slug text)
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

  draft_blocks := case when jsonb_array_length(selected.blocks_schema) > 0 then selected.blocks_schema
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

create function public.save_site_page(site uuid, page uuid, expected_revision integer, content jsonb)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  if jsonb_typeof(content) is distinct from 'array' or pg_column_size(content) > 150000 then
    raise exception 'Invalid blocks' using errcode = '22023';
  end if;
  if jsonb_array_length(content) > 100 or exists (
    select 1 from jsonb_array_elements(content) item
    where jsonb_typeof(item->'id') is distinct from 'string' or nullif(btrim(item->>'id'),'') is null
      or jsonb_typeof(item->'type') is distinct from 'string'
      or jsonb_typeof(item->'enabled') is distinct from 'boolean'
      or jsonb_typeof(item->'content') is distinct from 'object'
  ) or (select count(distinct item->>'id') from jsonb_array_elements(content) item) <> jsonb_array_length(content) then
    raise exception 'Invalid blocks' using errcode = '22023';
  end if;
  perform 1 from public.sites where id = site for update;
  update public.pages set blocks = content, revision = revision + 1
  where id = page and site_id = site and revision = expected_revision;
  if not found then raise exception 'Stale draft' using errcode = '40001'; end if;
end;
$$;

create function public.publish_client_site(site uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare selected public.sites%rowtype; version uuid;
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  select * into strict selected from public.sites where id = site for update;
  if selected.status = 'suspended' then
    raise exception 'Suspended site' using errcode = '22023';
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

create function public.restore_site_version(site uuid, version uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare selected public.sites%rowtype; saved jsonb;
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  select * into strict selected from public.sites where id = site for update;
  select snapshot into strict saved from public.site_versions where site_id = site and id = version;

  update public.sites set theme = saved->'theme' where id = site;
  delete from public.pages existing where existing.site_id = site and not exists (
    select 1 from jsonb_array_elements(saved->'pages') p where (p->>'id')::uuid = existing.id
  );
  insert into public.pages (id,workspace_id,site_id,slug,title,seo,blocks,"order",locale,revision)
  select id,selected.workspace_id,site,slug,title,seo,blocks,"order",locale,revision+1
  from jsonb_to_recordset(saved->'pages') as p(
    id uuid, slug text, title text, seo jsonb, blocks jsonb, "order" integer, locale text, revision integer
  )
  on conflict (id) do update set slug = excluded.slug, title = excluded.title, seo = excluded.seo,
    blocks = excluded.blocks, "order" = excluded."order", locale = excluded.locale, revision = pages.revision+1;
end;
$$;

create function public.set_site_suspension(site uuid, suspended boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  if suspended is null then raise exception 'Status required' using errcode = '22023'; end if;
  update public.sites
  set status = case when suspended then 'suspended'::public.site_status
                    when published_at is not null then 'live'::public.site_status
                    else 'draft'::public.site_status end
  where id = site and (suspended or status = 'suspended');
end;
$$;

revoke all on function public.create_client_site(uuid,uuid,text,text),
  public.save_site_page(uuid,uuid,integer,jsonb), public.publish_client_site(uuid),
  public.restore_site_version(uuid,uuid), public.set_site_suspension(uuid,boolean) from public, anon;
grant execute on function public.create_client_site(uuid,uuid,text,text),
  public.save_site_page(uuid,uuid,integer,jsonb), public.publish_client_site(uuid),
  public.restore_site_version(uuid,uuid), public.set_site_suspension(uuid,boolean) to authenticated;
