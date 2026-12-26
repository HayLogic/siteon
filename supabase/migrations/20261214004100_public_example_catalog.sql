create or replace function public.read_public_tenant(tenant uuid, revision uuid)
returns jsonb language sql stable security definer set search_path=''
as $$
  select jsonb_build_object('id',s.id,'workspaceId',s.workspace_id,'name',s.name,
    'subdomain',s.subdomain,'customDomain',s.custom_domain,'industry',t.industry,
    'theme',v.snapshot->'theme','logoPath',v.snapshot->'logoPath','publishedAt',v.created_at,'test',w.is_test or w.is_example,'example',w.is_example,
    'exampleShop',case when w.is_example and t.industry='shop' then (
      select jsonb_build_object('products',c.products,'categories',c.categories)
      from public.shop_catalogs c where c.site_id=s.id
    ) end,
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
