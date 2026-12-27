import { exampleStart } from "../../../../../../lib/examples";
import { notFound } from "next/navigation";
import { TenantSite } from "../../../../../../lib/tenant/blocks";
import { TenantPageView } from "../../../../../../lib/tenant/interaction";
import { findPage, readPublished,readPublicShop,publicTenantRpc } from "../../../../../../lib/tenant/published";

import { pageSeo, serializeSchema, structuredData } from "../../../../../../lib/tenant/seo";

import { shopPage } from "../../../../../../lib/shop/model";
import { defaultPrivacy,mapPrivacy,privacyTitle } from "../../../../../../lib/tenant/privacy";
import { ShopTracking } from "../../../../../../lib/shop/storefront";

export const revalidate = 300;
export async function generateStaticParams() { return []; }

async function pageData(params) {
  const {site,version,mode,slug} = await params;
  const published = await readPublished(site,version);
  if (!published) notFound();
  if (published.industry==="shop") published.shop=published.exampleShop ?? await readPublicShop(site,version);
  const privacy=slug?.length===1 && slug[0]==="privacy";
  const page=privacy?{slug:"privacy",locale:"hy",title:privacyTitle,blocks:[],
    seo:{description:privacyTitle+" · "+published.name}}:shopPage(published,slug) || findPage(published,slug);
  if (!page) notFound();
  return {site:{...published,test:published.example || published.test && mode[2]!=="1",flags:{powered_by:mode[0]==="1",geo:mode[1]==="1"}},page};
}

export async function generateMetadata({params}) {
  const {page,site}=await pageData(params);
  return pageSeo(site,page);
}

export default async function PublicTenant({params}) {
  const {site,page}=await pageData(params);
  const template=page.slug==="privacy"?await publicTenantRpc("tenant_privacy_template",{},{
    next:{revalidate:300},
  }):null;
  const notice=page.slug==="privacy"?<article className="tenant-section tenant-privacy-notice">
    <p>{site.example?"Այս ցուցադրական կայքում հայտերը և պատվերները չեն ուղարկվում ու չեն պահպանվում։":(template?.body || defaultPrivacy).replaceAll("{business}",()=>site.name)}</p>
    <p>{mapPrivacy}</p>
    <a href="/contact">Կապ բիզնեսի հետ</a>
  </article>:null;
  return <>{!site.example && <>{site.shop && <ShopTracking/>}<TenantPageView slug={page.slug} locale={page.locale || "hy"}/></>}<script type="application/ld+json" dangerouslySetInnerHTML={{__html:serializeSchema(structuredData(site,page))}}/><TenantSite site={site} page={page} notice={notice} booking={{
    slug:page.slug,locale:page.locale || "hy",
    example:site.example,exampleUrl:site.example?exampleStart(site.industry,true):undefined,
    siteKey:!site.example && process.env.TURNSTILE_SECRET_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY
      ? process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY : undefined,
  }}/></>;
}
