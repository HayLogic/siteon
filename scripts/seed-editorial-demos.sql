-- Run after seed-tenant-demos.sql, against a test database.
begin;

create temporary table editorial_demo_pages (industry text, name text, slug text, blocks jsonb) on commit drop;
insert into editorial_demo_pages values
('beauty','Լուսե','', '[
  {"id":"hero","type":"hero","enabled":true,"content":{"title":"Գեղեցկություն","titleAccent":"ձեր ռիթմով","brandSubtitle":"ԳԵՂԵՑԿՈՒԹՅԱՆ ՍՐԱՀ","eyebrow":"ԳԵՂԵՑԿՈՒԹՅԱՆ ՍՐԱՀ · ԵՐԵՎԱՆ","text":"Վարսահարդարում և եղունգների խնամք՝ հանգիստ միջավայրում։ Ընտրեք ծառայությունը և ամրագրեք ձեզ հարմար ժամը։","cta":"Ամրագրել այց","image":{"path":"10000000-0000-4000-8000-000000000002/editorial/beauty/hero.webp","alt":"Վարսահարդարը աշխատում է գեղեցկության սրահում"}}},
  {"id":"gallery","type":"gallery","enabled":true,"content":{"title":"Սրահից պատկերներ","eyebrow":"ԽՆԱՄՔԻ ՄԱՆՐՈՒՔՆԵՐ","items":[{"path":"10000000-0000-4000-8000-000000000002/editorial/beauty/about-warm.webp","alt":"Մազերի հարդարում սրահում"},{"path":"10000000-0000-4000-8000-000000000002/editorial/beauty/gallery-nails.webp","alt":"Բաց վարդագույն մատնահարդարում"},{"path":"10000000-0000-4000-8000-000000000002/editorial/beauty/styling.webp","alt":"Հարդարված ալիքավոր մազեր"},{"path":"10000000-0000-4000-8000-000000000002/editorial/beauty/care.webp","alt":"Մազերի լվացում սրահում"}]}},
  {"id":"footer","type":"footer","enabled":true,"content":{"text":"Խնամքի փոքր դադար քաղաքի առօրյայում։ Կայքը ցուցադրական օրինակ է։"}}
]'),
('beauty','Լուսե','services','[
  {"id":"services","type":"services","enabled":true,"content":{"title":"Խնամք՝ ըստ ձեր ցանկության","eyebrow":"ԾԱՌԱՅՈՒԹՅՈՒՆՆԵՐ","items":[
    {"name":"Կտրում և հարդարում","price":"8,000","image":{"path":"10000000-0000-4000-8000-000000000002/editorial/beauty/styling.webp","alt":"Ալիքավոր մազերի հարդարում"},"duration":"60 րոպե","description":"Կտրում և թեթև հարդարում՝ ըստ մազերի կառուցվածքի։"},
    {"name":"Դասական մատնահարդարում","price":"6,500","image":{"path":"10000000-0000-4000-8000-000000000002/editorial/beauty/manicure.webp","alt":"Մատնահարդարում սրահում"},"duration":"45 րոպե","description":"Եղունգների ձևավորում և նուրբ խնամք։"},
    {"name":"Մազերի խոնավեցնող խնամք","price":"10,000","image":{"path":"10000000-0000-4000-8000-000000000002/editorial/beauty/care.webp","alt":"Մազերի խնամք լվացման ընթացքում"},"duration":"50 րոպե","description":"Խնամք չոր մազերի համար՝ առանց ներկման։"}
  ]}},
  {"id":"faq","type":"faq","enabled":true,"content":{"title":"Հաճախ տրվող հարցեր","items":[
    {"question":"Ինչպե՞ս ամրագրել այցը։","answer":"Ընտրեք ծառայությունը և թողեք ձեր տվյալները կապի էջում։"},
    {"question":"Գինը փոխվո՞ւմ է ըստ մազերի երկարության։","answer":"Որոշ ծառայությունների վերջնական արժեքը ճշտվում է խորհրդատվության ժամանակ։"}
  ]}}
]'),
('beauty','Լուսե','about','[
  {"id":"about","type":"about","enabled":true,"content":{"eyebrow":"ՄԵՐ ՄԱՍԻՆ","title":"Պարզ և ուշադիր խնամք","image":{"path":"10000000-0000-4000-8000-000000000002/editorial/beauty/about-warm.webp","alt":"Վարսահարդարը հարդարում է այցելուի մազերը"},"text":"Լուսեն պատկերացնում ենք որպես սրահ, որտեղ խնամքի ընտրությունը սկսվում է զրույցից։ Նախ պարզում ենք՝ ինչ արդյունք եք ուզում և ինչպես եք նախընտրում խնամել մազերն առօրյայում։\n\nՍրահի այս ցուցադրական կայքը ցույց է տալիս, թե ինչպես կարող են ծառայությունները, գները և ամրագրումը տեղավորվել մեկ պարզ հարթակում։","featureTitle":"Ժամանակ խորհրդատվության համար","featureText":"Ծառայությունից առաջ քննարկեք ձեր ցանկությունն ու խնամքի տարբերակները։"}}
]'),
('beauty','Լուսե','contact','[
  {"id":"booking","type":"booking","enabled":true,"content":{"title":"Ամրագրեք ձեր այցը","eyebrow":"ԱՄՐԱԳՐՈՒՄ","text":"Գրեք ձեր անունը, հեռախոսահամարը և նախընտրած ծառայությունը։","bandTitle":"Ժամանակ հատկացրեք ձեզ","bandText":"Ընտրեք ծառայությունը և ուղարկեք ամրագրման հայտ։","location":"Երևան, Հայաստան"}},
  {"id":"contacts","type":"contacts","enabled":true,"content":{"title":"Այցելության ժամեր","hours":"Երկ–Ուրբ՝ 10:00–19:00\nՇաբաթ՝ 11:00–17:00"}}
]');

update public.sites s set name=d.name
from (select distinct industry,name from editorial_demo_pages) d,public.workspaces w
where w.id=s.workspace_id and w.is_test and s.subdomain='lh-'||d.industry;

update public.pages p set blocks=d.blocks,revision=revision+1
from public.sites s join public.workspaces w on w.id=s.workspace_id
join editorial_demo_pages d on s.subdomain='lh-'||d.industry
where p.site_id=s.id and p.slug=d.slug and p.locale='hy' and w.is_test and p.blocks is distinct from d.blocks;

with targets as (
  select s.id,s.workspace_id,s.theme,jsonb_agg(
    jsonb_build_object('id',coalesce(p.id,md5(s.id::text||':hy:'||d.slug)::uuid),
      'slug',d.slug,'locale','hy','title',coalesce(p.title,d.name),'seo','{}'::jsonb,
      'order',coalesce(p."order",0),'revision',coalesce(p.revision,0),'blocks',d.blocks)
    order by d.slug) pages
  from public.sites s join public.workspaces w on w.id=s.workspace_id
  join editorial_demo_pages d on s.subdomain='lh-'||d.industry
  left join public.pages p on p.site_id=s.id and p.slug=d.slug and p.locale='hy'
  where w.is_test and s.status='live' group by s.id
)
insert into public.site_versions(workspace_id,site_id,snapshot)
select workspace_id,id,jsonb_build_object('theme',theme,'pages',pages) from targets t
where not exists(select 1 from public.site_versions v where v.site_id=t.id
  and v.id=(select latest.id from public.site_versions latest where latest.site_id=t.id order by created_at desc,id desc limit 1)
  and v.snapshot->'pages'=t.pages);

commit;
