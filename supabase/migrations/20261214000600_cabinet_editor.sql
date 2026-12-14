create function private.cabinet_plan(workspace uuid, site uuid default null)
returns public.plans language sql stable security definer set search_path=''
as $$
  select p from public.subscriptions s join public.plans p on p.id=s.plan_id
  where s.workspace_id=workspace and (s.site_id=site or s.site_id is null)
    and s.status in ('active','unpaid','suspended')
  order by (s.site_id is not null) desc,s.created_at desc limit 1
$$;

create function public.cabinet_request_quota(tenant uuid)
returns integer language plpgsql stable security definer set search_path=''
as $$
declare w uuid; first_day timestamptz := date_trunc('month',now() at time zone 'Asia/Yerevan') at time zone 'Asia/Yerevan';
begin
  select workspace_id into w from public.sites where id=tenant;
  if private.cabinet_role(w) is null then raise insufficient_privilege; end if;
  return greatest(0,coalesce(((private.cabinet_plan(w,tenant)).limits->>'change_requests')::int,0)
    - (select count(*) from public.change_requests where workspace_id=w and site_id=tenant
        and created_at>=first_day and created_at<(date_trunc('month',now() at time zone 'Asia/Yerevan')+interval '1 month') at time zone 'Asia/Yerevan'));
end
$$;

create function public.cabinet_request_change(tenant uuid, message text)
returns void language plpgsql security definer set search_path=''
as $$
declare w uuid;
begin
  select workspace_id into w from public.sites where id=tenant for update;
  if private.cabinet_role(w) is distinct from 'owner' then raise insufficient_privilege; end if;
  if length(coalesce(btrim(message),'')) not between 1 and 2000 then raise invalid_parameter_value; end if;
  if public.cabinet_request_quota(tenant)<1 then raise exception 'Monthly change quota reached' using errcode='PT429'; end if;
  insert into public.change_requests(workspace_id,site_id,text,sla_due_at,manager_id)
  values(w,tenant,btrim(message),now()+interval '2 days',(select manager_id from public.workspaces where id=w));
end
$$;

create function public.cabinet_save_block(tenant uuid, draft uuid, revision integer, block_id text, fields jsonb)
returns void language plpgsql security definer set search_path=''
as $$
declare w uuid; p public.pages%rowtype; b jsonb; position integer; allowed text[];
begin
  select workspace_id into w from public.sites where id=tenant for update;
  if private.cabinet_role(w) is distinct from 'owner' then raise insufficient_privilege; end if;
  select * into strict p from public.pages where id=draft and site_id=tenant and workspace_id=w;
  if p.revision<>revision then raise exception 'Stale draft' using errcode='40001'; end if;
  select value,(ordinality-1)::int into strict b,position
    from jsonb_array_elements(p.blocks) with ordinality where value->>'id'=block_id;
  allowed:=case b->>'type'
    when 'hero' then array['title','text','cta','image']
    when 'about' then array['title','text','image']
    when 'services' then array['title','text','items']
    when 'gallery' then array['title','items']
    when 'faq' then array['title','items']
    when 'map' then array['title','address']
    when 'booking' then array['title','text']
    when 'contacts' then array['title','text','phone','email','address','hours','whatsapp','viber','telegram']
    when 'contact' then array['title','text','phone','email','address','hours','whatsapp','viber','telegram']
    when 'footer' then array['text']
    else array[]::text[] end;
  if jsonb_typeof(fields) is distinct from 'object' or pg_column_size(fields)>40000
    or exists(select 1 from jsonb_each(fields) f where not (f.key=any(allowed))
      or jsonb_typeof(f.value)<>case when f.key='image' then 'object' when f.key='items' then 'array'
        when f.key in ('whatsapp','viber') then 'boolean' else 'string' end)
    then raise invalid_parameter_value; end if;
  if exists(select 1 from jsonb_array_elements(case when fields?'image' then jsonb_build_array(fields->'image')
      when b->>'type'='gallery' then coalesce(fields->'items','[]'::jsonb) else '[]'::jsonb end) image
    where image->>'path' is null or split_part(image->>'path','/',1)<>w::text or not exists(
      select 1 from storage.objects o where o.bucket_id='tenant-public' and o.name=image->>'path'))
    then raise invalid_parameter_value; end if;
  update public.pages set blocks=jsonb_set(p.blocks,array[position::text,'content'],(b->'content')||fields),
    revision=p.revision+1 where id=p.id;
end
$$;

create table private.cabinet_uploads (
  path text primary key, workspace_id uuid not null references public.workspaces on delete cascade,
  bytes integer not null, reserved_at timestamptz not null default now()
);
alter table private.cabinet_uploads enable row level security;

create function public.cabinet_reserve_photo(tenant uuid, bytes integer)
returns text language plpgsql security definer set search_path=''
as $$
declare w uuid; path text; quota bigint; used bigint;
begin
  select workspace_id into w from public.sites where id=tenant;
  if private.cabinet_role(w) is distinct from 'owner' then raise insufficient_privilege; end if;
  if bytes is null or bytes<1 or bytes>1048576 then raise invalid_parameter_value; end if;
  perform 1 from public.workspaces where id=w for update;
  quota:=coalesce(((private.cabinet_plan(w,tenant)).limits->>'storage_mb')::bigint,0)*1048576;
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
create function private.publish_snapshot(site uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare selected public.sites%rowtype; version uuid;
begin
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

create or replace function public.publish_client_site(site uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  return private.publish_snapshot(site);
end
$$;

alter table public.tasks drop constraint tasks_kind_check;
alter table public.tasks add constraint tasks_kind_check check(kind in ('reminder','build_site','cabinet_publish'));

create function public.cabinet_publish(tenant uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare w uuid; version uuid;
begin
  select workspace_id into w from public.sites where id=tenant for update;
  if private.cabinet_role(w) is distinct from 'owner' then raise insufficient_privilege; end if;
  version:=private.publish_snapshot(tenant);
  insert into public.tasks(workspace_id,site_id,text,kind,author_id,manager_id)
  values(w,tenant,'Հաճախորդը հրապարակել է կայքի փոփոխությունները','cabinet_publish',auth.uid(),
    (select manager_id from public.workspaces where id=w));
  return version;
end
$$;
revoke execute on function private.cabinet_plan(uuid,uuid),private.publish_snapshot(uuid) from public,anon,authenticated;
revoke execute on function public.cabinet_request_quota(uuid),public.cabinet_request_change(uuid,text),
  public.cabinet_save_block(uuid,uuid,integer,text,jsonb),public.cabinet_reserve_photo(uuid,integer),
  public.cabinet_publish(uuid) from public,anon;
grant execute on function public.cabinet_request_quota(uuid),public.cabinet_request_change(uuid,text),
  public.cabinet_save_block(uuid,uuid,integer,text,jsonb),public.cabinet_reserve_photo(uuid,integer),
  public.cabinet_publish(uuid) to authenticated;
create or replace function public.update_work_item(item uuid, item_type text, new_status text)
returns void language plpgsql security definer set search_path=''
as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  if item_type='build' and new_status in ('open','done') then
    update public.tasks set done=(new_status='done') where id=item and kind in ('build_site','cabinet_publish');
  elsif item_type='request' and new_status in ('new','in_progress','done','closed') then
    update public.change_requests set status=new_status where id=item;
  else raise invalid_parameter_value; end if;
  if not found then raise no_data_found; end if;
end
$$;
