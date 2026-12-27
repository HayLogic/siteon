create or replace function private.editor_fields(kind text) returns jsonb
language sql immutable set search_path='' as $$
  select case kind
    when 'quick_answer' then '[{"key":"text","type":"textarea","label":"1–2 նախադասություն՝ ով, ինչ, որտեղ և ինչպես պատվիրել"}]'
    when 'hero' then '[{"key":"title","type":"text","label":"Վերնագիր","required":true},{"key":"text","type":"textarea","label":"Տեքստ"},{"key":"cta","type":"text","label":"Կոճակի տեքստ"},{"key":"image","type":"image","label":"Ֆոնային լուսանկար"},{"key":"eyebrow","type":"text","label":"Վերնամասի փոքր վերնագիր"},{"key":"titleAccent","type":"text","label":"Վերնագրի երկրորդ տող"},{"key":"brandSubtitle","type":"text","label":"Բրենդի ենթավերնագիր"}]'
    when 'services' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"text","type":"textarea","label":"Նկարագրություն"},{"key":"items","type":"repeatable","label":"Ծառայություններ","fields":[{"key":"name","type":"text","label":"Անուն","required":true},{"key":"price","type":"price","label":"Գին (֏)"},{"key":"duration","type":"text","label":"Տևողություն"},{"key":"description","type":"textarea","label":"Կարճ նկարագրություն"},{"key":"image","type":"image","label":"Լուսանկար"}]},{"key":"eyebrow","type":"text","label":"Բաժնի փոքր վերնագիր"}]'
    when 'about' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"text","type":"textarea","label":"Մեր մասին","rich":true},{"key":"image","type":"image","label":"Լուսանկար"},{"key":"photos","type":"image_list","label":"Լուսանկարներ"},{"key":"highlights","type":"repeatable","label":"Կարևոր փաստեր","fields":[{"key":"title","type":"text","label":"Վերնագիր","required":true},{"key":"text","type":"textarea","label":"Նկարագրություն"}]},{"key":"team","type":"repeatable","label":"Թիմ","fields":[{"key":"name","type":"text","label":"Անուն","required":true},{"key":"role","type":"text","label":"Դեր","required":true},{"key":"image","type":"image","label":"Լուսանկար"},{"key":"verified","type":"toggle","label":"Հաստատված իրական անձ"}]},{"key":"eyebrow","type":"text","label":"Բաժնի փոքր վերնագիր"},{"key":"featureTitle","type":"text","label":"Առանձնահատկության վերնագիր"},{"key":"featureText","type":"text","label":"Առանձնահատկության տեքստ"}]'
    when 'gallery' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"items","type":"image_list","label":"Լուսանկարներ"}]'
    when 'testimonials' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"items","type":"repeatable","label":"Կարծիքներ","fields":[{"key":"name","type":"text","label":"Հեղինակ","required":true},{"key":"quote","type":"textarea","label":"Կարծիք","required":true},{"key":"source","type":"url","label":"Աղբյուրի հղում","required":true},{"key":"verified","type":"toggle","label":"Հաստատված իրական կարծիք"}]}]'
    when 'faq' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"items","type":"repeatable","label":"Հարցեր","fields":[{"key":"question","type":"text","label":"Հարց","required":true},{"key":"answer","type":"textarea","label":"Պատասխան","required":true}]}]'
    when 'map' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"address","type":"text","label":"Հասցե"}]'
    when 'booking' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"text","type":"textarea","label":"Հայտի նկարագրություն"},{"key":"eyebrow","type":"text","label":"Ամրագրման փոքր վերնագիր"},{"key":"bandTitle","type":"text","label":"Ամրագրման կոչի վերնագիր"},{"key":"bandText","type":"text","label":"Ամրագրման կոչի տեքստ"},{"key":"location","type":"text","label":"Տեղադրություն"}]'
    when 'contacts' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"text","type":"textarea","label":"Նկարագրություն"},{"key":"address","type":"text","label":"Հասցե","required":true},{"key":"latitude","type":"text","variant":"latitude","label":"Լայնություն"},{"key":"longitude","type":"text","variant":"longitude","label":"Երկայնություն"},{"key":"phone","type":"phone","label":"Հեռախոս"},{"key":"email","type":"email","label":"Էլ․ փոստ"},{"key":"whatsapp","type":"toggle","label":"WhatsApp"},{"key":"viber","type":"toggle","label":"Viber"},{"key":"telegram","type":"text","label":"Telegram-ի օգտանուն"},{"key":"hours","type":"textarea","label":"Աշխատանքային ժամեր"},{"key":"areaServed","type":"text","label":"Սպասարկման քաղաք կամ տարածք"},{"key":"priceRange","type":"text","label":"Գների միջակայք (ըստ ցանկության)"},{"key":"instagram","type":"url","label":"Instagram-ի HTTPS հղում"},{"key":"facebook","type":"url","label":"Facebook-ի HTTPS հղում"},{"key":"tiktok","type":"url","label":"TikTok-ի HTTPS հղում"}]'
    when 'footer' then '[{"key":"text","type":"textarea","label":"Ստորագրի տեքստ"}]'
    else null end::jsonb
$$;

create function private.tenant_faq_draft(industry text) returns jsonb
language sql immutable set search_path='' as $$
  select jsonb_build_object('id','tenant-faq','type','faq','enabled',true,'content',jsonb_build_object(
    'title','Հաճախ տրվող հարցեր','items',jsonb_build_array(
      jsonb_build_object('question',case industry
        when 'tourism' then 'Ուղևորության համար վիզա պե՞տք է։'
        when 'beauty' then 'Ինչպե՞ս ամրագրել այցելություն սրահ։'
        when 'dental' then 'Ինչպե՞ս ամրագրել ատամնաբույժի այցելություն։'
        when 'restaurant' then 'Ինչպե՞ս ամրագրել սեղան։'
        when 'auto' then 'Ինչպե՞ս գրանցվել մեքենայի սպասարկման համար։'
        when 'education' then 'Ինչպե՞ս գրանցվել դասընթացի։'
        else 'Ինչպե՞ս պատվիրել ապրանք։' end,'answer',case when industry='tourism' then '[Նշեք պաշտոնական պահանջները կամ ստուգման հղումը]' else '[Նշեք գրանցման կամ պատվիրելու եղանակը]' end),
      jsonb_build_object('question','Վճարման ի՞նչ եղանակներ կան։','answer','[Նշեք վճարման իրական եղանակները]'),
      jsonb_build_object('question',case when industry='tourism' then 'Ինչպե՞ս չեղարկել ամրագրումը։' else 'Որո՞նք են աշխատանքային ժամերը։' end,
        'answer',case when industry='tourism' then '[Նշեք չեղարկման իրական պայմանները]' else '[Նշեք իրական աշխատանքային ժամերը]' end),
      jsonb_build_object('question','Որտե՞ղ եք գտնվում։','answer','[Նշեք հասցեն կամ սպասարկման տարածքը]'),
      jsonb_build_object('question',case industry
        when 'shop' then 'Կա՞ առաքում կամ ինքնուրույն վերցնելու հնարավորություն։'
        when 'restaurant' then 'Ինչպե՞ս կարող եմ վերցնել կամ ստանալ պատվերը։'
        when 'auto' then 'Ի՞նչ է պետք բերել սպասարկման այցելության ժամանակ։'
        when 'education' then 'Դասերն ինչպե՞ս են անցկացվում։'
        else 'Ի՞նչ է պետք իմանալ առաջին այցելությունից առաջ։' end,
        'answer','[Նշեք առաքման, այցելության կամ մասնակցության իրական պայմանները]')
    )
  ))
$$;

update public.templates t set blocks_schema=(
  select coalesce(jsonb_agg(case when b->>'type'='contacts' then jsonb_set(b,'{fields}',private.editor_fields('contacts'))
    else b end order by n),'[]') from jsonb_array_elements(t.blocks_schema) with ordinality x(b,n)
  where b->>'type' not in ('faq','quick_answer')
) || jsonb_build_array(
  private.tenant_faq_draft(t.industry)||jsonb_build_object('fields',private.editor_fields('faq')),
  '{"id":"quick-answer","type":"quick_answer","enabled":true,"content":{"text":""}}'::jsonb
    ||jsonb_build_object('fields',private.editor_fields('quick_answer'))
);

create function private.tenant_geo_draft_blocks(blocks jsonb, slug text, industry text) returns jsonb
language plpgsql immutable set search_path='' as $$
declare result jsonb:=blocks; faq jsonb; draft jsonb;
begin
  if slug in ('','about','services','shop') and not exists(
    select 1 from jsonb_array_elements(result) b where b->>'type'='quick_answer'
  ) then
    result:='[{"id":"quick-answer","type":"quick_answer","enabled":true,"content":{"text":""}}]'::jsonb||result;
  end if;
  if slug=(case when industry='shop' then 'shop' else 'services' end) then
    draft:=private.tenant_faq_draft(industry);
    select b into faq from jsonb_array_elements(result) b where b->>'type'='faq' limit 1;
    if faq is null then
      result:=result||jsonb_build_array(draft);
    elsif jsonb_array_length(coalesce(faq#>'{content,items}','[]'))=0 then
      select jsonb_agg(case when b->>'id'=faq->>'id' then
        jsonb_set(b,'{content,items}',draft#>'{content,items}') else b end order by n)
      into result from jsonb_array_elements(result) with ordinality x(b,n);
    end if;
  end if;
  return result;
end
$$;

create function private.seed_tenant_geo_blocks() returns trigger
language plpgsql security definer set search_path='' as $$
declare industry text;
begin
  select t.industry into industry from public.sites s join public.templates t on t.id=s.template_id where s.id=new.site_id;
  if new.locale='hy' and not exists(select 1 from public.site_versions where site_id=new.site_id) then
    new.blocks:=private.tenant_geo_draft_blocks(new.blocks,new.slug,industry);
  end if;
  return new;
end
$$;
create trigger seed_tenant_geo_blocks before insert on public.pages
for each row execute function private.seed_tenant_geo_blocks();

-- Update editable drafts only. Existing published answers stay as the business approved them.
with drafts as (
  select p.id,private.tenant_geo_draft_blocks(p.blocks,p.slug,t.industry) as blocks
  from public.pages p join public.sites s on s.id=p.site_id join public.templates t on t.id=s.template_id
  where p.locale='hy' and s.status<>'archived'
)
update public.pages p set blocks=d.blocks,revision=p.revision+1
from drafts d where d.id=p.id and p.blocks is distinct from d.blocks;

create function private.validate_tenant_faq_publication() returns trigger
language plpgsql security definer set search_path='' as $$
declare page_slug text; page jsonb; faq jsonb;
begin
  select case when t.industry='shop' then 'shop' else 'services' end into page_slug
  from public.sites s join public.templates t on t.id=s.template_id
  join public.workspaces w on w.id=s.workspace_id where s.id=new.site_id and not w.is_test;
  if page_slug is null then return new; end if;
  select p into page from jsonb_array_elements(new.snapshot->'pages') p
  where p->>'slug'=page_slug and coalesce(p->>'locale','hy')='hy';
  if page is null then return new; end if;
  select b into faq from jsonb_array_elements(page->'blocks') b
    where b->>'type'='faq' and b->>'enabled'='true' limit 1;
  if faq is null or jsonb_array_length(coalesce(faq#>'{content,items}','[]')) not between 4 and 8
    or exists(select 1 from jsonb_array_elements(faq#>'{content,items}') item where
      nullif(btrim(item->>'question'),'') is null or nullif(btrim(item->>'answer'),'') is null
      or private.editor_has_placeholder(item)) then
    raise exception 'Review and complete 4–8 FAQ answers' using errcode='PT424';
  end if;
  return new;
end
$$;
create trigger validate_tenant_faq_publication before insert on public.site_versions
for each row execute function private.validate_tenant_faq_publication();

alter table public.shop_catalogs add column updated_at timestamptz;
create function private.stamp_shop_catalog() returns trigger
language plpgsql set search_path='' as $$
begin
  if tg_op='INSERT' or old.products is distinct from new.products or old.categories is distinct from new.categories then
    new.updated_at:=now();
  end if;
  return new;
end
$$;
create trigger stamp_shop_catalog before insert or update on public.shop_catalogs
for each row execute function private.stamp_shop_catalog();

create or replace function public.read_public_shop(tenant uuid, version uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('products',coalesce(c.products,'[]'),'categories',coalesce(c.categories,'[]'),'updatedAt',c.updated_at)
  from public.sites s join public.templates t on s.template_id=t.id
  left join public.shop_catalogs c on c.site_id=s.id
  where s.id=tenant and t.industry='shop' and s.status='live' and version=(
    select id from public.site_versions where site_id=s.id order by created_at desc,id desc limit 1)
$$;
