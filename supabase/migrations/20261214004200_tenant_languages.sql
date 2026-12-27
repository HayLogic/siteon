create table public.site_languages (
  site_id uuid not null, workspace_id uuid not null,
  locale text not null check(locale in ('ru','en')),
  status text not null check(status in ('draft','ready','disabled')),
  price_amd integer not null check(price_amd>=0),
  catalog jsonb not null default '{}', published_catalog jsonb not null default '{}',
  primary key(site_id,locale),
  foreign key(workspace_id,site_id) references public.sites(workspace_id,id) on delete cascade
);
alter table public.site_languages enable row level security;
revoke all on public.site_languages from anon,authenticated;
grant select on public.site_languages to authenticated;
create policy site_language_read on public.site_languages for select to authenticated
using (private.is_team() or (status<>'disabled' and private.cabinet_role(workspace_id)='owner'));
create trigger audit_site_languages after insert or update or delete on public.site_languages
for each row execute function private.record_change();

create table private.language_addon_rates (
  singleton boolean primary key default true check(singleton), amount integer not null check(amount between 0 and 1000000)
);
insert into private.language_addon_rates(amount) values(2000);
alter table private.language_addon_rates enable row level security;

create table private.language_addon_periods (
  id bigint generated always as identity primary key,
  site_id uuid not null,
  locale text not null,
  price_amd integer not null,
  starts_on date not null,
  ends_on date,
  foreign key(site_id,locale) references public.site_languages(site_id,locale) on delete cascade
);
create unique index one_open_language_period on private.language_addon_periods(site_id,locale) where ends_on is null;
alter table private.language_addon_periods enable row level security;

create function public.language_addon_rate() returns integer
language plpgsql stable security definer set search_path='' as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  return (select amount from private.language_addon_rates);
end
$$;
create function public.set_language_addon_rate(price integer) returns void
language plpgsql security definer set search_path='' as $$
declare previous integer;
begin
  if private.team_role() is distinct from 'superadmin' or not private.is_team() then raise insufficient_privilege; end if;
  if price is null or price not between 0 and 1000000 then raise invalid_parameter_value; end if;
  select amount into previous from private.language_addon_rates for update;
  update private.language_addon_rates set amount=price;
  insert into public.audit_log(actor_id,action,entity,before,after)
    values(auth.uid(),'update','language_addon_rates',jsonb_build_object('amount',previous),jsonb_build_object('amount',price));
end
$$;

create function public.manage_site_language(tenant uuid, language text, operation text) returns void
language plpgsql security definer set search_path='' as $$
declare s public.sites%rowtype; l public.site_languages%rowtype; previous jsonb; next_pages jsonb;
  today date:=(statement_timestamp() at time zone 'Asia/Yerevan')::date;
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  if language not in ('ru','en') or language is null or operation not in ('enable','disable','ready') or operation is null
    then raise invalid_parameter_value; end if;
  perform pg_advisory_xact_lock(hashtextextended('siteon:billing',0));
  select * into strict s from public.sites where id=tenant and status<>'archived' for update;
  if exists(select 1 from public.workspaces where id=s.workspace_id and is_internal) then raise insufficient_privilege; end if;
  select * into l from public.site_languages where site_id=tenant and locale=language for update;
  if operation='enable' then
    if l.status in ('draft','ready') then return; end if;
    insert into public.site_languages(site_id,workspace_id,locale,status,price_amd,catalog)
      values(tenant,s.workspace_id,language,'draft',(select amount from private.language_addon_rates),
        coalesce((select jsonb_build_object(
          'products',coalesce((select jsonb_object_agg(p->>'slug',jsonb_build_object('name',p->>'name','short',p->>'short',
            'description',p->>'description','sizes',p->'sizes','colors',p->'colors')) from jsonb_array_elements(c.products) p),'{}'),
          'categories',coalesce((select jsonb_object_agg(g->>'slug',jsonb_build_object('name',g->>'name')) from jsonb_array_elements(c.categories) g),'{}'))
          from public.shop_catalogs c where c.site_id=tenant),'{}'))
    on conflict(site_id,locale) do update set status='draft';
    insert into public.pages(workspace_id,site_id,slug,locale,title,blocks,seo,"order")
      select workspace_id,site_id,slug,language,title,blocks,seo,"order"
      from public.pages where site_id=tenant and locale='hy' on conflict(site_id,locale,slug) do nothing;
  elsif operation='disable' and l.status in ('draft','ready') then
    update public.site_languages set status='disabled' where site_id=tenant and locale=language;
    update private.language_addon_periods set ends_on=today where site_id=tenant and locale=language and ends_on is null;
  elsif operation='ready' and l.status in ('draft','ready') then
    if s.status<>'live' or not exists(select 1 from public.pages where site_id=tenant and locale=language and slug='')
      or exists(select 1 from public.pages h where h.site_id=tenant and h.locale='hy' and not exists(
        select 1 from public.pages p where p.site_id=tenant and p.locale=language and p.slug=h.slug))
      or exists(select 1 from public.pages p where p.site_id=tenant and p.locale=language
        and (private.editor_has_placeholder(p.seo) or private.editor_has_placeholder(p.blocks)))
      or private.editor_has_placeholder(l.catalog) then raise exception 'Complete the translation before publishing' using errcode='PT422'; end if;
    update public.site_languages set status='ready',published_catalog=catalog where site_id=tenant and locale=language;
    if l.status='draft' then
      insert into private.language_addon_periods(site_id,locale,price_amd,starts_on) values(tenant,language,l.price_amd,today);
    end if;
  else
    return;
  end if;
  if operation='ready' or (operation='disable' and l.status='ready') then
    select snapshot into strict previous from public.site_versions where site_id=tenant order by created_at desc,id desc limit 1;
    select coalesce(jsonb_agg(p),'[]') into next_pages from jsonb_array_elements(previous->'pages') p
      where coalesce(p->>'locale','hy')<>language;
    if operation='ready' then
      next_pages:=next_pages||(select jsonb_agg(to_jsonb(p) order by p."order",p.id)
        from public.pages p where p.site_id=tenant and p.locale=language);
    end if;
    insert into public.site_versions(workspace_id,site_id,created_by,snapshot)
      values(s.workspace_id,tenant,auth.uid(),jsonb_set(previous,'{pages}',next_pages));
    delete from public.site_versions where site_id=tenant and id in (select id from public.site_versions where site_id=tenant order by created_at desc,id desc offset 10);
  end if;
  insert into public.audit_log(workspace_id,actor_id,action,entity,entity_id,before,after)
    values(s.workspace_id,auth.uid(),'language_'||operation,'site_languages',tenant::text,
      jsonb_build_object('locale',language,'status',l.status),
      jsonb_build_object('locale',language,'status',case operation when 'enable' then 'draft' when 'disable' then 'disabled' else 'ready' end));
end
$$;

create function public.save_language_catalog(tenant uuid, language text, translated jsonb) returns void
language plpgsql security definer set search_path='' as $$
begin
  if jsonb_typeof(translated)<>'object' or pg_column_size(translated)>120000 or
    translated-'products'-'categories'<>'{}'::jsonb then raise invalid_parameter_value; end if;
  update public.site_languages set catalog=translated where site_id=tenant and locale=language and status<>'disabled'
    and (private.is_team() or status='ready' and private.cabinet_role(workspace_id)='owner');
  if not found then raise insufficient_privilege; end if;
end
$$;

create function public.published_site_languages(tenant uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_object_agg(l.locale,l.published_catalog),'{}')
  from public.site_languages l join public.sites s on s.id=l.site_id
  where s.id=tenant and s.status='live' and l.status='ready'
$$;

create function private.protect_language_drafts() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.locale in ('ru','en') and auth.uid() is not null and not private.is_team() and not exists(
    select 1 from public.site_languages l where l.site_id=new.site_id and l.locale=new.locale and l.status='ready'
      and private.cabinet_role(l.workspace_id)='owner'
  ) then raise insufficient_privilege; end if;
  return new;
end
$$;
create trigger protect_language_drafts before update on public.pages for each row execute function private.protect_language_drafts();

revoke execute on function public.language_addon_rate(),public.set_language_addon_rate(integer),public.manage_site_language(uuid,text,text),
  public.save_language_catalog(uuid,text,jsonb),public.published_site_languages(uuid) from public,anon;
grant execute on function public.language_addon_rate(),public.set_language_addon_rate(integer),public.manage_site_language(uuid,text,text),
  public.save_language_catalog(uuid,text,jsonb) to authenticated;
grant execute on function public.published_site_languages(uuid) to anon,authenticated,service_role;

create or replace function private.publish_snapshot(site uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare selected public.sites%rowtype; version uuid;
begin
  select * into strict selected from public.sites where id = site for update;
  if selected.status = 'suspended' then
    raise exception 'Suspended site' using errcode = '22023';
  end if;
  if exists(select 1 from public.pages p where p.site_id=site and (p.locale='hy' or exists(select 1 from public.site_languages l where l.site_id=site and l.locale=p.locale and l.status='ready')) and (
    private.editor_has_placeholder(p.seo) or exists(select 1 from jsonb_array_elements(p.blocks) b
      where private.editor_has_placeholder(b->'content')))) then
    raise exception 'Unreplaced placeholders' using errcode='PT422';
  end if;
  update public.site_languages set published_catalog=catalog where site_id=site and status='ready';
  insert into public.site_versions (workspace_id,site_id,created_by,snapshot)
  values (selected.workspace_id,site,auth.uid(),
    jsonb_build_object('theme',selected.theme,'logoPath',selected.logo_path,'pages',coalesce((
      select jsonb_agg(to_jsonb(p) order by p."order",p.id) from public.pages p where p.site_id = site and (p.locale='hy' or exists(select 1 from public.site_languages l where l.site_id=site and l.locale=p.locale and l.status='ready'))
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

create function public.request_site_language(tenant uuid, language text) returns void
language plpgsql security definer set search_path='' as $$
declare s public.sites%rowtype; request_text text;
begin
  if language not in ('ru','en') or language is null then raise invalid_parameter_value; end if;
  select * into strict s from public.sites where id=tenant and status<>'archived' for update;
  if private.cabinet_role(s.workspace_id) is distinct from 'owner' then raise insufficient_privilege; end if;
  if exists(select 1 from public.site_languages l where l.site_id=tenant and l.locale=language and l.status<>'disabled')
    then return; end if;
  request_text:='Ավելացնել լեզու՝ '||case language when 'ru' then 'Русский' else 'English' end;
  if exists(select 1 from public.change_requests r where r.site_id=tenant and r.text=request_text
    and r.status in ('new','in_progress')) then return; end if;
  insert into public.change_requests(workspace_id,site_id,text,manager_id,sla_due_at)
    values(s.workspace_id,tenant,request_text,(select manager_id from public.workspaces where id=s.workspace_id),now()+interval '2 days');
end
$$;
revoke execute on function public.request_site_language(uuid,text) from public,anon;
grant execute on function public.request_site_language(uuid,text) to authenticated;

create or replace function public.save_editor_pages(tenant uuid, drafts jsonb, emergency boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare item jsonb; metadata jsonb; result jsonb:='{}'; page_id uuid; next_revision integer;
begin
  if jsonb_typeof(drafts) is distinct from 'array' or jsonb_array_length(drafts)>30 then raise invalid_parameter_value; end if;
  for item in select * from jsonb_array_elements(drafts) loop
    if coalesce(item->>'revision','') !~ '^[0-9]+$' then raise invalid_parameter_value; end if;
    page_id:=(item->>'id')::uuid;
    metadata:=item->'seo';
    if jsonb_typeof(metadata) is distinct from 'object'
      or exists(select 1 from jsonb_each(metadata) e where e.key in ('title','description','pageHeading') and jsonb_typeof(e.value)<>'string')
      or length(coalesce(metadata->>'title',''))>120 or length(coalesce(metadata->>'description',''))>200 or length(coalesce(metadata->>'pageHeading',''))>120
      then raise invalid_parameter_value; end if;
    next_revision:=public.save_editor_draft(tenant,page_id,(item->>'revision')::integer,item->'blocks',emergency);
    update public.pages set seo=(seo-'title'-'description'-'pageHeading')||jsonb_strip_nulls(jsonb_build_object(
      'title',nullif(btrim(metadata->>'title'),''),'description',nullif(btrim(metadata->>'description'),''),
      'pageHeading',nullif(btrim(metadata->>'pageHeading'),'')
    )) where id=page_id;
    result:=result||jsonb_build_object(page_id::text,next_revision);
  end loop;
  return result;
end
$$;
