create or replace function private.editor_fields(kind text) returns jsonb
language sql immutable set search_path='' as $$
  select case kind
    when 'hero' then '[{"key":"title","type":"text","label":"Վերնագիր","required":true},{"key":"text","type":"textarea","label":"Տեքստ"},{"key":"cta","type":"text","label":"Կոճակի տեքստ"},{"key":"image","type":"image","label":"Ֆոնային լուսանկար"},{"key":"eyebrow","type":"text","label":"Վերնամասի փոքր վերնագիր"},{"key":"titleAccent","type":"text","label":"Վերնագրի երկրորդ տող"},{"key":"brandSubtitle","type":"text","label":"Բրենդի ենթավերնագիր"}]'
    when 'services' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"text","type":"textarea","label":"Նկարագրություն"},{"key":"items","type":"repeatable","label":"Ծառայություններ","fields":[{"key":"name","type":"text","label":"Անուն","required":true},{"key":"price","type":"price","label":"Գին (֏)"},{"key":"duration","type":"text","label":"Տևողություն"},{"key":"description","type":"textarea","label":"Կարճ նկարագրություն"},{"key":"image","type":"image","label":"Լուսանկար"}]},{"key":"eyebrow","type":"text","label":"Բաժնի փոքր վերնագիր"}]'
    when 'about' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"text","type":"textarea","label":"Մեր մասին","rich":true},{"key":"image","type":"image","label":"Լուսանկար"},{"key":"photos","type":"image_list","label":"Լուսանկարներ"},{"key":"highlights","type":"repeatable","label":"Կարևոր փաստեր","fields":[{"key":"title","type":"text","label":"Վերնագիր","required":true},{"key":"text","type":"textarea","label":"Նկարագրություն"}]},{"key":"team","type":"repeatable","label":"Թիմ","fields":[{"key":"name","type":"text","label":"Անուն","required":true},{"key":"role","type":"text","label":"Դեր","required":true},{"key":"image","type":"image","label":"Լուսանկար"},{"key":"verified","type":"toggle","label":"Հաստատված իրական անձ"}]},{"key":"eyebrow","type":"text","label":"Բաժնի փոքր վերնագիր"},{"key":"featureTitle","type":"text","label":"Առանձնահատկության վերնագիր"},{"key":"featureText","type":"text","label":"Առանձնահատկության տեքստ"}]'
    when 'gallery' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"items","type":"image_list","label":"Լուսանկարներ"}]'
    when 'testimonials' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"items","type":"repeatable","label":"Կարծիքներ","fields":[{"key":"name","type":"text","label":"Հեղինակ","required":true},{"key":"quote","type":"textarea","label":"Կարծիք","required":true},{"key":"source","type":"url","label":"Աղբյուրի հղում","required":true},{"key":"verified","type":"toggle","label":"Հաստատված իրական կարծիք"}]}]'
    when 'faq' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"items","type":"repeatable","label":"Հարցեր","fields":[{"key":"question","type":"text","label":"Հարց","required":true},{"key":"answer","type":"textarea","label":"Պատասխան","required":true}]}]'
    when 'map' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"address","type":"text","label":"Հասցե"}]'
    when 'booking' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"text","type":"textarea","label":"Հայտի նկարագրություն"},{"key":"eyebrow","type":"text","label":"Ամրագրման փոքր վերնագիր"},{"key":"bandTitle","type":"text","label":"Ամրագրման կոչի վերնագիր"},{"key":"bandText","type":"text","label":"Ամրագրման կոչի տեքստ"},{"key":"location","type":"text","label":"Տեղադրություն"}]'
    when 'contacts' then '[{"key":"title","type":"text","label":"Վերնագիր"},{"key":"text","type":"textarea","label":"Նկարագրություն"},{"key":"address","type":"text","label":"Հասցե","required":true},{"key":"latitude","type":"text","variant":"latitude","label":"Լայնություն"},{"key":"longitude","type":"text","variant":"longitude","label":"Երկայնություն"},{"key":"phone","type":"phone","label":"Հեռախոս"},{"key":"email","type":"email","label":"Էլ․ փոստ"},{"key":"whatsapp","type":"toggle","label":"WhatsApp"},{"key":"viber","type":"toggle","label":"Viber"},{"key":"telegram","type":"text","label":"Telegram-ի օգտանուն"},{"key":"hours","type":"textarea","label":"Աշխատանքային ժամեր"},{"key":"instagram","type":"url","label":"Instagram-ի HTTPS հղում"},{"key":"facebook","type":"url","label":"Facebook-ի HTTPS հղում"},{"key":"tiktok","type":"url","label":"TikTok-ի HTTPS հղում"}]'
    when 'footer' then '[{"key":"text","type":"textarea","label":"Ստորագրի տեքստ"}]'
    else null end::jsonb
$$;

update public.templates t set blocks_schema=(
  select jsonb_agg(case when b->>'type' in ('contacts','contact')
    then jsonb_set(b,'{fields}',private.editor_fields('contacts')) else b end order by n)
  from jsonb_array_elements(t.blocks_schema) with ordinality as x(b,n)
) where jsonb_array_length(t.blocks_schema)>0;

create or replace function private.validate_editor_fields(definition jsonb, content jsonb, workspace uuid) returns boolean
language plpgsql stable set search_path='' as $$
declare field jsonb; value jsonb; item jsonb; kind text; field_key text; txt text;
begin
  if jsonb_typeof(content) is distinct from 'object' or definition is null then return false; end if;
  if exists(select 1 from jsonb_object_keys(content) k where not exists(
    select 1 from jsonb_array_elements(definition) d where d->>'key'=k
  )) then return false; end if;
  for field in select * from jsonb_array_elements(definition) loop
    field_key:=field->>'key'; kind:=field->>'type'; value:=content->field_key;
    if value is null or value='null' then
      if field->'required'='true'::jsonb then return false; end if;
      continue;
    end if;
    if kind='toggle' then
      if jsonb_typeof(value)<>'boolean' then return false; end if;
    elsif kind in ('repeatable','image_list') then
      -- Pre-form versions used a single working-hours line.
      if field_key='hours' and jsonb_typeof(value)='string' and length(value #>> '{}')<=1000 then continue; end if;
      if jsonb_typeof(value)<>'array' then return false; end if;
      if jsonb_array_length(value)>40 then return false; end if;
      for item in select * from jsonb_array_elements(value) loop
        if kind='repeatable' then
          if not private.validate_editor_fields(field->'fields',item,workspace) then return false; end if;
          if field->>'variant'='week' and ((item->>'day') not in ('mon','tue','wed','thu','fri','sat','sun') or
            (coalesce(item->>'from','')='')<>(coalesce(item->>'to','')='')) then return false; end if;
        elsif not private.validate_editor_fields('[{"key":"asset","type":"image","label":"Image","required":true}]',jsonb_build_object('asset',item),workspace) then return false;
        end if;
      end loop;
      if field->>'variant'='week' and (select count(distinct row->>'day') from jsonb_array_elements(value) row)<>jsonb_array_length(value) then return false; end if;
    elsif kind='image' then
      if jsonb_typeof(value)<>'object' or jsonb_typeof(value->'alt') is distinct from 'string' or
        length(value->>'alt')>160 or split_part(coalesce(value->>'path',''),'/',1)<>workspace::text or
        not exists(select 1 from storage.objects where bucket_id='tenant-public' and name=value->>'path')
        then return false; end if;
    else
      if jsonb_typeof(value)<>'string' then return false; end if;
      txt:=btrim(value #>> '{}');
      if length(txt)>(case when kind='textarea' then 4000 else 250 end) or
        (txt='' and field->'required'='true'::jsonb) then return false; end if;
      if txt<>'' and field->>'variant' in ('latitude','longitude') then
        if txt !~ '^-?([0-9]+([.][0-9]+)?|[.][0-9]+)$' then return false; end if;
        if abs(txt::numeric)>(case when field->>'variant'='latitude' then 90 else 180 end) then return false; end if;
      end if;
      if txt='' or (kind<>'time' and txt ~ '^\[[^\[\]\r\n]+\]$') then continue; end if;
      if kind='phone' and regexp_replace(txt,'[ ()-]','','g') !~ '^\+?[0-9]{7,15}$' then return false; end if;
      if kind='email' and txt !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then return false; end if;
      if kind='url' and txt !~ '^https?://[A-Za-z0-9]([^[:space:]]*)$' then return false; end if;
      if kind='time' and txt !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then return false; end if;
      if kind='price' and txt !~ '^[0-9][0-9 ,]*(\.[0-9]{1,2})?( ?֏)?$' then return false; end if;
      if field_key='telegram' and txt !~ '^@?[A-Za-z][A-Za-z0-9_]{4,31}$' then return false; end if;
    end if;
  end loop;
  return true;
end
$$;


create or replace function public.register_start_offer(
  request_id uuid, lead_name text, lead_phone text, lead_email text,
  tracking jsonb, details jsonb, fingerprint text, version text, agreed boolean, accepted_privacy text
) returns uuid
language plpgsql security definer set search_path='' as $$
declare ticket uuid; start_plan uuid;
begin
  if request_id is null then raise invalid_parameter_value; end if;
  -- Browser retries of the same form share a single lead and subscription.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(request_id::text,0));
  select o.token into ticket from private.onboardings o join public.leads l on l.id=o.lead_id
    where o.request_id=register_start_offer.request_id and o.expires_at>now()
      and lower(l.email)=lower(lead_email) and l.phone=lead_phone;
  if found then return ticket; end if;
  if length(coalesce(btrim(details->>'address'),'')) not between 1 and 250 then
    raise exception 'A business address is required' using errcode='PT423';
  end if;
  if accepted_privacy is null or accepted_privacy is distinct from (public.marketing_privacy()->>'version')
    then raise invalid_parameter_value; end if;
  if (details->>'industry') is distinct from (public.industry_catalog()#>>'{other,industry}')
    and not exists(select 1 from public.templates t where t.industry=details->>'industry')
  then raise exception 'Unknown industry' using errcode='PT422'; end if;
  select p.id into strict start_plan from public.plans p where p.code='start';
  ticket:=public.begin_onboarding(lead_name,lead_phone,lead_email,tracking,coalesce(details,'{}'::jsonb)-'plan',fingerprint);
  perform public.complete_onboarding(ticket,start_plan,version,agreed);
  update private.onboardings set request_id=register_start_offer.request_id,privacy_version=accepted_privacy where token=ticket;
  return ticket;
end
$$;
