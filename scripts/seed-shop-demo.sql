-- Run after uploading the shop WebP photos. Only the seeded test workspace is eligible.
begin;
do $$
declare w constant uuid:='10000000-0000-4000-8000-000000000002'; tenant uuid;
  prefix text:=w||'/editorial/shop/';
  blocks jsonb; product jsonb; products jsonb:='[]';
begin
  if not exists(select 1 from public.workspaces where id=w and is_test) then
    raise exception 'The shop demo requires the SiteOn test workspace';
  end if;
  if exists(select 1 from public.sites where subdomain='lh-shop' and workspace_id<>w) then
    raise exception 'The requested shop demo hostname is already in use';
  end if;
  if not exists(select 1 from storage.objects where bucket_id='tenant-public' and name=prefix||'hero.webp') then
    raise exception 'Upload the licensed shop photos first';
  end if;
  insert into public.sites(workspace_id,name,subdomain,template_id,theme,status,published_at)
  select w,'Հատիկ · փորձնական խանութ','lh-shop',id,theme_defaults,'live',now()
  from public.templates where industry='shop'
  on conflict(subdomain) do update set name=excluded.name,template_id=excluded.template_id,
    theme=excluded.theme,status='live',published_at=now()
  returning id into tenant;

  blocks:=jsonb_build_array(
    jsonb_build_object('id','hero','type','hero','enabled',true,'content',jsonb_build_object(
      'title','Սուրճ՝ ձեր առավոտի համար','titleAccent','Հատիկից մինչև բաժակ','eyebrow','Փորձնական խանութ',
      'text','Սուրճի հատիկներ և թարմ պատրաստված ըմպելիքներ։ Ապրանքներն ու գները ցուցադրական են։',
      'cta','Դիտել ապրանքները','image',jsonb_build_object('path',prefix||'hero.webp','alt','Բարիստան սուրճի վրա կաթով նախշ է նկարում'))),
    jsonb_build_object('id','footer','type','footer','enabled',true,'content',jsonb_build_object(
      'text','Հատիկը SiteOn-ի ցուցադրական խանութ է։ Այստեղ իրական վաճառք չկա։'))
  );
  insert into public.pages(workspace_id,site_id,slug,title,blocks,"order") values
  (w,tenant,'','Գլխավոր',blocks,0),
  (w,tenant,'shop','Խանութ','[]',1),
  (w,tenant,'about','Մեր մասին',jsonb_build_array(jsonb_build_object('id','about','type','about','enabled',true,
    'content',jsonb_build_object('title','Մեր սուրճի մասին','text','Հատիկը հորինված սուրճի խանութ է։ Տեսականին ցույց է տալիս, թե ինչպես կարելի է ներկայացնել ապրանքները, դրանց չափերն ու ստացման տարբերակները։',
      'image',jsonb_build_object('path',prefix||'beans.webp','alt','Բոված սուրճի հատիկներ')))),2),
  (w,tenant,'contact','Կապ մեզ հետ','[
    {"id":"booking","type":"booking","enabled":true,"content":{"title":"Առաքում և վերցնում","text":"Սա ցուցադրական օրինակ է։ Իրական առաքում կամ վճարում չկա։ Փորձնական պատվերի ձևում կարող եք ընտրել հասցեով ստացում կամ ինքնուրույն վերցնում։","bandTitle":"Ընտրեք ձեր սուրճը","bandText":"Ավելացրեք ապրանքը զամբյուղում և փորձեք պատվերի ձևը։"}},
    {"id":"contacts","type":"contacts","enabled":true,"content":{"title":"Ցուցադրական կոնտակտներ","address":"Երևան, Փորձնական փողոց 10 (հորինված հասցե)","phone":"+374 10 000 000","hours":"Երկ–Շաբ՝ 10:00–18:00"}},
    {"id":"map","type":"map","enabled":true,"content":{"title":"Փորձնական հասցեի քարտեզ"}}
  ]',3)
  on conflict(site_id,locale,slug) do update set title=excluded.title,blocks=excluded.blocks,"order"=excluded."order";
  insert into public.subscriptions(workspace_id,site_id,plan_id,price_amd,status)
  select w,tenant,id,price_amd,'active' from public.plans where code='start'
    and not exists(select 1 from public.subscriptions where site_id=tenant);

  for product in select value from jsonb_array_elements('[
    {"slug":"latte","name":"Վանիլային լատե","price":1400,"oldPrice":1600,"short":"Էսպրեսո, կաթ և վանիլ։","description":"Փափուկ համով սուրճ՝ տաք կաթով ու վանիլի թեթև բույրով։","category":"drinks","sizes":["250 մլ","350 մլ"],"colors":[],"status":"available","featured":true,"alt":"Լատե՝ կաթի փրփուրով"},
    {"slug":"beans","name":"Միջին բովման հատիկներ","price":4200,"oldPrice":null,"short":"Հավասարակշռված համ՝ շոկոլադի նոտաներով։","description":"Ամբողջական հատիկներ՝ տնային սրճեփի կամ ֆիլտրի համար։","category":"coffee","sizes":["250 գ","500 գ"],"colors":[],"status":"preorder","featured":true,"alt":"Բոված սուրճի հատիկներ"},
    {"slug":"filter","name":"Դասական կապուչինո","price":1000,"oldPrice":null,"short":"Էսպրեսո և թավշյա կաթնափրփուր։","description":"Թարմ աղացած սուրճով պատրաստված կապուչինո։","category":"drinks","sizes":[],"colors":[],"status":"available","featured":true,"alt":"Կաթնափրփուրով սուրճ՝ սպիտակ բաժակով"}
  ]'::jsonb) loop
    products:=products||jsonb_build_array((product-'alt')||jsonb_build_object('photos',jsonb_build_array(
      jsonb_build_object('path',prefix||(product->>'slug')||'.webp','alt',product->>'alt')) || case when product->>'slug'='latte' then jsonb_build_array(
        jsonb_build_object('path',prefix||'hero.webp','alt','Լատեի պատրաստում')) else '[]'::jsonb end));
  end loop;
  insert into public.shop_catalogs(site_id,workspace_id,products,categories) values
  (tenant,w,products,'[{"slug":"coffee","name":"Սուրճի հատիկներ"},{"slug":"drinks","name":"Ըմպելիքներ"}]')
  on conflict(site_id) do update set products=excluded.products,categories=excluded.categories,
    revision=shop_catalogs.revision+1;

  perform private.publish_snapshot(tenant);
end
$$;
commit;
