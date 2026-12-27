import "server-only";
import { createHash,createHmac } from "node:crypto";
import { notificationDb } from "../notifications/server";
import { publicTenantRpc } from "./published";
import { localizedCatalog } from "./languages";
import { canonicalOrigin,canonicalUrl,indexPages,structuredData } from "./seo";

export function indexNowKey(site) {
  const secret=process.env.INDEXNOW_KEY_SECRET;
  return secret?createHmac("sha256",secret).update("siteon-indexnow:"+site).digest("hex"):null;
}

function fingerprint(site,page) {
  const shop=localizedCatalog(site.shop,site.languages?.[page.locale]);
  const catalog=page.slug==="shop"?[shop?.products,shop?.categories]:page.category?
    shop.products.filter(product=>product.category===page.category.slug):page.product?
    shop.categories.find(category=>category.slug===page.product.category):
    !page.slug?[(shop?.products || []).filter(product=>product.featured).slice(0,4),shop?.categories]:null;
  const teasers=!page.slug?site.pages.filter(item=>["services","about"].includes(item.slug) &&
    (item.locale || "hy")===(page.locale || "hy")):null;
  return createHash("sha256").update(JSON.stringify([page,site.name,site.logoPath,site.theme,
    site.pages.find(item=>item.slug==="contact")?.blocks,structuredData(site,page),catalog,teasers])).digest("hex");
}

export async function dispatchIndexNow() {
  const db=notificationDb();
  if (!db || !process.env.INDEXNOW_KEY_SECRET) return;
  const {data,error}=await db.rpc("claim_tenant_indexnow");
  if (error) throw new Error("Unable to claim IndexNow jobs");
  await Promise.all(data.map(async job=>{
    let accepted=null;
    try {
      const args={tenant:job.site_id,revision:job.version};
      const site=await publicTenantRpc("read_public_tenant",args);
      if (!site || site.test) {
        accepted=job.fingerprints;
        return;
      }
      if (site.industry==="shop") {
        site.shop=await publicTenantRpc("read_public_shop",{tenant:job.site_id,version:job.version});
      }
      site.languages=await publicTenantRpc("published_site_languages",{tenant:job.site_id});
      const next=Object.fromEntries(indexPages(site).map(page=>[canonicalUrl(site,page),fingerprint(site,page)]));
      const urls=Object.keys(next).filter(url=>next[url]!==job.fingerprints[url]);
      if (urls.length) {
        const origin=canonicalOrigin(site);
        const key=indexNowKey(job.site_id);
        const response=await fetch("https://api.indexnow.org/indexnow",{
          method:"POST",headers:{"Content-Type":"application/json"},signal:AbortSignal.timeout(8000),
          body:JSON.stringify({host:new URL(origin).hostname,key,keyLocation:origin+"/"+key+".txt",urlList:urls}),
        });
        if (!response.ok) return;
      }
      accepted=next;
    } catch {
      // The database schedules the next attempt and retains the last accepted fingerprints.
    } finally {
      const {error}=await db.rpc("finish_tenant_indexnow",{site:job.site_id,token:job.lease,revision:job.generation,accepted});
      if (error) throw new Error("Unable to finish IndexNow job");
    }
  }));
}
