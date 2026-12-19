-- Run against the local database after the normal seed.
begin;
insert into public.sites (workspace_id,name,subdomain,template_id,theme,status,published_at)
select w.id,'TEST · '||t.name,'lh-'||t.industry,t.id,t.theme_defaults,'live',now()
from public.workspaces w cross join public.templates t
where w.id='10000000-0000-4000-8000-000000000002' and w.is_test and t.industry<>'shop'
on conflict (subdomain) do nothing;

insert into public.site_versions(workspace_id,site_id,snapshot)
select s.workspace_id,s.id,jsonb_build_object('theme',t.theme_defaults,'pages',
  private.split_tenant_pages(s.id,jsonb_build_array(jsonb_build_object('title',s.name,'slug','','locale','hy',
    'seo',jsonb_build_object('description','Փորձնական կայք · '||t.name),'blocks',t.blocks_schema))))
from public.sites s join public.templates t on t.id=s.template_id
join public.workspaces w on w.id=s.workspace_id
where w.id='10000000-0000-4000-8000-000000000002' and w.is_test and t.industry<>'shop'
  and s.subdomain='lh-'||t.industry and s.status='live'
  and not exists (select 1 from public.site_versions v where v.site_id=s.id);

insert into public.subscriptions(workspace_id,plan_id,site_id,status,price_amd)
select s.workspace_id,p.id,s.id,'active',p.price_amd
from public.sites s join public.templates t on t.id=s.template_id
join public.workspaces w on w.id=s.workspace_id
join public.plans p on p.code=case when t.industry='beauty' then 'start' else 'business' end
where w.id='10000000-0000-4000-8000-000000000002' and w.is_test and t.industry<>'shop' and s.subdomain='lh-'||t.industry
  and s.status='live' and not exists (select 1 from public.subscriptions sub where sub.site_id=s.id);
commit;
