import { exampleStart } from "../../../../../../lib/examples";
import { notFound } from "next/navigation";
import { TenantSite } from "../../../../../../lib/tenant/blocks";
import { TenantPageView } from "../../../../../../lib/tenant/interaction";
import { findPage, readPublished,readPublicShop,readPublishedLanguages,publicTenantRpc } from "../../../../../../lib/tenant/published";

import { pageSeo, serializeSchema, structuredData } from "../../../../../../lib/tenant/seo";

import { tenantUi,localizedCatalog,localeOf } from "../../../../../../lib/tenant/languages";
import { shopPage } from "../../../../../../lib/shop/model";
import { defaultPrivacy,mapPrivacy } from "../../../../../../lib/tenant/privacy";
import { ShopTracking } from "../../../../../../lib/shop/storefront";

export const revalidate = 0;

async function pageData(params) {
  const {site,version,mode,slug} = await params;
  const published = await readPublished(site,version);
  if (!published) notFound();
  const locale=localeOf(slug?.[0]);
  const parts=locale==="hy"?slug || []:slug.slice(1);
  const languages=await readPublishedLanguages(site);
  const pages=published.pages.filter(page=>!page.locale || page.locale==="hy" || Object.hasOwn(languages || {},page.locale));
  if (locale!=="hy" && !Object.hasOwn(languages || {},locale)) notFound();
  const catalog=published.industry==="shop"?(published.exampleShop ?? await readPublicShop(site,version)):null;
  const shop=localizedCatalog(catalog,languages?.[locale]);
  const tenant={...published,pages,languages,shop};
  const privacy=parts.length===1 && parts[0]==="privacy";
  const title=tenantUi(locale).privacy;
  const page=privacy?{slug:"privacy",locale,title,blocks:[],
    seo:{description:title+" · "+published.name}}:shopPage(tenant,parts,locale) || findPage(tenant,slug);
  if (!page) notFound();
  return {site:{...tenant,test:published.example || published.test && mode[2]!=="1",flags:{powered_by:mode[0]==="1",geo:mode[1]==="1"}},page};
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
  const ui=tenantUi(page.locale);
  const notice=page.slug==="privacy"?<article className="tenant-section tenant-privacy-notice">
    <p>{site.example?"Այս ցուցադրական կայքում հայտերը և պատվերները չեն ուղարկվում ու չեն պահպանվում։":(template?.body || defaultPrivacy).replaceAll("{business}",()=>site.name)}</p>
    <p>{mapPrivacy}</p>
    <a href={page.locale==="hy"?"/contact":"/"+page.locale+"/contact"}>{ui.contact}</a>
  </article>:null;
  return <>{!site.example && <>{site.shop && <ShopTracking/>}<TenantPageView slug={page.slug} locale={page.locale || "hy"}/></>}<script type="application/ld+json" dangerouslySetInnerHTML={{__html:serializeSchema(structuredData(site,page))}}/><TenantSite site={site} page={page} notice={notice} booking={{
    slug:page.slug,locale:page.locale || "hy",
    example:site.example,exampleUrl:site.example?exampleStart(site.industry,true):undefined,
    siteKey:!site.example && process.env.TURNSTILE_SECRET_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY
      ? process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY : undefined,
  }}/></>;
}
