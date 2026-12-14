create function public.resolve_public_tenant(hostname text, label text default null)
returns jsonb language sql stable security definer set search_path=''
as $$
  select jsonb_build_object('site',s.id,'version',v.id,'status',s.status,
    'geo',coalesce(p.limits->'geo'='true'::jsonb,false),
    'badge',coalesce(p.limits->'powered_by'='true'::jsonb,false))
  from public.sites s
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

create function public.read_public_tenant(tenant uuid, revision uuid)
returns jsonb language sql stable security definer set search_path=''
as $$
  select jsonb_build_object('id',s.id,'workspaceId',s.workspace_id,'name',s.name,
    'subdomain',s.subdomain,'customDomain',s.custom_domain,'industry',t.industry,
    'theme',v.snapshot->'theme','publishedAt',v.created_at,'test',w.is_test,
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

revoke execute on function public.resolve_public_tenant(text,text),public.read_public_tenant(uuid,uuid) from public;
grant execute on function public.resolve_public_tenant(text,text),public.read_public_tenant(uuid,uuid) to anon,authenticated;
