with copy(industry, accent, surface, font, title, service, about) as (values
  ('beauty','#843957','#faedf2','Georgia','Գեղեցկության սրահ','Վարսահարդարում','Ներկայացրեք ձեր սրահը և մասնագետներին։'),
  ('dental','#08687c','#e8f6fa','Manrope','Ատամնաբուժական կլինիկա','Խորհրդատվություն','Ներկայացրեք ձեր կլինիկան և բժշկական թիմը։'),
  ('restaurant','#8a401a','#fff1df','Georgia','Ռեստորան և սրճարան','Օրվա ուտեստ','Ներկայացրեք ձեր խոհանոցը և սրահը։'),
  ('auto','#37497e','#eceffc','Manrope','Ավտոսերվիս','Ախտորոշում','Ներկայացրեք ձեր արհեստանոցը և սպասարկման պայմանները։'),
  ('education','#246247','#e7f6ee','Noto Sans Armenian','Կրթական կենտրոն','Դասընթաց','Ներկայացրեք ձեր կենտրոնը և դասավանդողներին։')
)
update public.templates t set
  theme_defaults=jsonb_build_object('key',c.industry,'accent',c.accent,'surface',c.surface,'font',c.font),
  blocks_schema=(
    select jsonb_agg(jsonb_build_object('id',b.kind,'type',b.kind,'enabled',true,'content',b.content) order by b.position)
    from (values
      (1,'hero',jsonb_build_object('title',c.title||' · Նմուշ','text','Օրինակային տեքստ։ Փոխարինեք ձեր բիզնեսի նկարագրությամբ։','cta','Ամրագրել')),
      (2,'services',jsonb_build_object('title','Ծառայություններ և գներ','items',jsonb_build_array(jsonb_build_object('name',c.service||' · Նմուշ','price','[Նշեք գինը]')))),
      (3,'about',jsonb_build_object('title','Մեր մասին','text','[Փոխարինեք] '||c.about)),
      (4,'gallery','{"title":"Լուսանկարներ","items":[]}'::jsonb),
      (5,'testimonials','{"title":"Կարծիքներ","items":[]}'::jsonb),
      (6,'faq','{"title":"Հարցեր և պատասխաններ","items":[{"question":"Ինչպե՞ս ամրագրել։","answer":"[Փոխարինեք] Նկարագրեք ամրագրման կարգը։"}]}'::jsonb),
      (7,'map','{"title":"Ինչպես գտնել մեզ","address":""}'::jsonb),
      (8,'booking','{"title":"Ամրագրում","text":"[Փոխարինեք] Նշեք՝ ինչպես եք հաստատում հայտերը։"}'::jsonb),
      (9,'contacts','{"title":"Կապ","phone":"","email":"","address":"","hours":""}'::jsonb),
      (10,'footer','{"text":""}'::jsonb)
    ) b(position,kind,content)
  )
from copy c where t.industry=c.industry;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('tenant-public','tenant-public',true,10485760,array['image/jpeg','image/png','image/webp','image/avif']);

-- Only publish-ready images belong here. Keep private uploads in workspace-assets.
create policy tenant_media_read on storage.objects for select to authenticated
using (bucket_id='tenant-public' and (select private.is_team()));
create policy tenant_media_upload on storage.objects for insert to authenticated
with check (bucket_id='tenant-public' and (select private.is_team()) and exists (
  select 1 from public.workspaces w where w.id::text=(storage.foldername(name))[1] and not w.is_internal
));
