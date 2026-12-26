alter table private.onboardings add column site_id uuid references public.sites on delete set null,
  add column data_ready_at timestamptz, add column review_draft jsonb, add column approved_at timestamptz;
create function private.create_onboarding_draft(client uuid, template uuid, title text, slug text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  selected public.templates%rowtype;
  site uuid;
  draft_blocks jsonb;
begin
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


revoke execute on function private.create_onboarding_draft(uuid,uuid,text,text) from public,anon,authenticated;

create or replace function public.complete_onboarding(ticket uuid, selected_plan uuid, version text, agreed boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare flow private.onboardings%rowtype; lead public.leads%rowtype; plan public.plans%rowtype;
  manager uuid; workspace uuid; subscription uuid; invite uuid; template uuid; draft uuid;
begin
  select * into strict flow from private.onboardings where token=ticket and expires_at>now() for update;
  if flow.workspace_id is not null then return flow.workspace_id; end if;
  if agreed is distinct from true or version is null or version is distinct from (public.onboarding_contract()->>'version') then raise invalid_parameter_value; end if;
  select * into strict plan from public.plans where id=selected_plan and coalesce((limits->>'pages')::int,0)>0;
  select * into strict lead from public.leads where id=flow.lead_id;
  if exists(select 1 from auth.users a join public.users u on u.id=a.id
      where lower(a.email)=lower(lead.email) and u.role not in ('owner','staff')) then raise invalid_parameter_value; end if;
  select u.id into manager from public.users u where u.role='manager'
  order by (select count(*) from public.tasks t where t.manager_id=u.id and not t.done),u.id limit 1;
  if manager is null then
    select id into manager from public.users where role='superadmin' order by id limit 1;
  end if;
  if manager is null then raise exception 'No onboarding manager' using errcode='PT503'; end if;
  insert into public.workspaces(name,industry,phone,address,instagram,utm_source,manager_id)
    values(lead.name,lead.intake->>'industry',lead.phone,lead.intake->>'address',lead.intake->>'instagram',
    lead.utm->>'utm_source',manager) returning id into workspace;
  select id into strict template from public.templates where industry=case when lead.intake->>'industry'='other'
    then public.industry_catalog()#>>'{other,template}' else lead.intake->>'industry' end;
  draft:=private.create_onboarding_draft(workspace,template,lead.name,'site-'||replace(workspace::text,'-',''));
  insert into public.subscriptions(workspace_id,site_id,plan_id,status,price_amd)
    values(workspace,draft,plan.id,'pending',plan.price_amd) returning id into subscription;
  insert into public.tasks(workspace_id,site_id,kind,text,due_at,manager_id)
    values(workspace,draft,'build_site','Ստեղծել նոր հաճախորդի կայքը · '||lead.name||
      case when lead.intake->>'industry'=public.industry_catalog()#>>'{other,industry}'
        then ' · ոլորտը նշված չէ' else '' end,now()+interval '2 days',manager);
  insert into public.cabinet_staff_invites(workspace_id,email,membership_role)
    values(workspace,lower(lead.email),'owner') returning id into invite;
  insert into private.notification_jobs(kind,entity_id) values('owner_invite',invite);
  update private.onboardings set workspace_id=workspace,subscription_id=subscription,site_id=draft,
    terms_version=version,accepted_at=now(),expires_at=now()+interval '7 days' where token=ticket;
  return workspace;
end
$$;

create or replace function public.onboarding_confirmation(ticket uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('name',w.name) from private.onboardings o
  join public.workspaces w on w.id=o.workspace_id
  where o.token=ticket and o.expires_at>now() and o.accepted_at is not null
$$;

create or replace function public.start_offer() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('price',p.price_amd,'version',public.onboarding_contract()->>'version',
    'privacy_version',public.marketing_privacy()->>'version','ready',true)
  from public.plans p where p.code='start'
$$;

create function private.onboarding_draft(tenant uuid) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object('theme',s.theme,'logoPath',s.logo_path,
    'pages',(select jsonb_agg(to_jsonb(p) order by p."order",p.id) from public.pages p where p.site_id=s.id),
    'shop',(select jsonb_build_object('products',c.products,'categories',c.categories) from public.shop_catalogs c where c.site_id=s.id))
  from public.sites s where s.id=tenant
$$;
revoke execute on function private.onboarding_draft(uuid) from public,anon,authenticated;

create function public.onboarding_progress(client uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare o private.onboardings%rowtype; tenant public.sites%rowtype; stage integer;
begin
  if not private.is_team() and private.cabinet_role(client) is distinct from 'owner' then raise insufficient_privilege; end if;
  select * into o from private.onboardings where workspace_id=client;
  if not found then return null; end if;
  select * into tenant from public.sites where id=o.site_id;
  stage:=case
    when exists(select 1 from public.payments where subscription_id=o.subscription_id and status='paid') then 5
    when tenant.published_at is not null then 4
    when o.review_draft is not null and o.review_draft=private.onboarding_draft(o.site_id) then 3
    when o.data_ready_at is not null then 2
    when exists(select 1 from public.workspace_members m join auth.users u on u.id=m.user_id
      where m.workspace_id=client and m.role='owner' and u.email_confirmed_at is not null) then 1
    else 0 end;
  return jsonb_build_object('stage',stage,'site',o.site_id);
end
$$;

create function public.submit_onboarding_details(client uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if private.cabinet_role(client) is distinct from 'owner' then raise insufficient_privilege; end if;
  update private.onboardings set data_ready_at=now(),review_draft=null
    where workspace_id=client and site_id is not null and approved_at is null;
  if not found then raise invalid_parameter_value; end if;
  update public.tasks set text='Տվյալները պատրաստ են',done=false
    where workspace_id=client and kind='build_site' and site_id=(select site_id from private.onboardings where workspace_id=client);
end
$$;

create function public.mark_onboarding_site_ready(tenant uuid, slug text) returns void
language plpgsql security definer set search_path='' as $$
declare w uuid;
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  select workspace_id into strict w from public.sites where id=tenant for update;
  if not exists(select 1 from private.onboardings where site_id=tenant and data_ready_at is not null and approved_at is null)
    then raise invalid_parameter_value; end if;
  if exists(select 1 from public.pages p where p.site_id=tenant and (
    private.editor_has_placeholder(p.seo) or exists(select 1 from jsonb_array_elements(p.blocks) b where private.editor_has_placeholder(b->'content'))))
    then raise exception 'Unreplaced placeholders' using errcode='PT422'; end if;
  update public.sites set subdomain=slug where id=tenant;
  update private.onboardings set review_draft=private.onboarding_draft(tenant) where site_id=tenant;
  update public.tasks set text='Կայքը պատրաստ է',done=true where workspace_id=w and site_id=tenant and kind='build_site';
end
$$;

create function private.guard_onboarding_publication() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if old.published_at is null and new.published_at is not null and exists(
    select 1 from private.onboardings where site_id=new.id and approved_at is null)
  then raise exception 'Owner approval required' using errcode='PT422'; end if;
  return new;
end
$$;
create trigger onboarding_owner_approval before update of published_at on public.sites
  for each row execute function private.guard_onboarding_publication();

create function public.review_onboarding_site(tenant uuid, message text default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare w uuid; o private.onboardings%rowtype; version uuid;
begin
  select workspace_id into strict w from public.sites where id=tenant for update;
  if private.cabinet_role(w) is distinct from 'owner' then raise insufficient_privilege; end if;
  select * into strict o from private.onboardings where site_id=tenant and approved_at is null for update;
  if o.review_draft is null or o.review_draft is distinct from private.onboarding_draft(tenant) then raise invalid_parameter_value; end if;
  if message is not null then
    if length(btrim(message)) not between 1 and 2000 then raise invalid_parameter_value; end if;
    insert into public.change_requests(workspace_id,site_id,text,manager_id,sla_due_at)
      values(w,tenant,btrim(message),(select manager_id from public.workspaces where id=w),now()+interval '2 days');
    update private.onboardings set review_draft=null where site_id=tenant;
    update public.tasks set done=false,text='Հաճախորդը փոփոխություն է խնդրել' where workspace_id=w and site_id=tenant and kind='build_site';
    return null;
  end if;
  update private.onboardings set approved_at=now() where site_id=tenant;
  version:=private.publish_snapshot(tenant);
  update public.workspaces set status='active' where id=w;
  return version;
end
$$;

revoke execute on function public.onboarding_progress(uuid),public.submit_onboarding_details(uuid),
 public.mark_onboarding_site_ready(uuid,text),public.review_onboarding_site(uuid,text) from public,anon;
grant execute on function public.onboarding_progress(uuid),public.submit_onboarding_details(uuid),
 public.mark_onboarding_site_ready(uuid,text),public.review_onboarding_site(uuid,text) to authenticated;

create or replace function private.cabinet_plan(workspace uuid, site uuid default null)
returns public.plans language sql stable security definer set search_path=''
as $$
  select p from public.subscriptions s join public.plans p on p.id=s.plan_id
  where s.workspace_id=workspace and (s.site_id=site or s.site_id is null)
    and (s.status in ('active','unpaid','suspended') or (s.status='pending' and exists(
      select 1 from private.onboardings o where o.subscription_id=s.id and o.site_id=site)))
  order by (s.site_id is not null) desc,s.created_at desc limit 1
$$;
