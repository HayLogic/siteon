import { cache } from "react";
import { supabaseConfig } from "../supabase/config";

export const tenantTag = id => "tenant:" + id;

export async function publicTenantRpc(name, args, cacheOptions) {
  const config = supabaseConfig();
  if (!config) return null;
  const response = await fetch(new URL("/rest/v1/rpc/" + name, config.url), {
    method:"POST",
    headers:{ apikey:config.key, "Content-Type":"application/json" },
    body:JSON.stringify(args),
    signal:AbortSignal.timeout(5000),
    ...(cacheOptions || {cache:"no-store"}),
  });
  if (!response.ok) throw new Error("Tenant lookup failed (" + response.status + ")");
  return response.json();
}

export const readPublished = cache((id, version) => publicTenantRpc("read_public_tenant", {
  tenant:id, revision:version,
}, {cache:"force-cache",next:{revalidate:300,tags:[tenantTag(id)]}}));

export function findPage(site, segments = []) {
  const [locale,...rest] = segments;
  const localized = ["hy","en","ru"].includes(locale);
  const slug = (localized ? rest : segments).join("/");
  return site.pages.find(page => page.slug === slug && (page.locale || "hy") === (localized ? locale : "hy"));
}

export const readPublicShop = cache((id, version) => publicTenantRpc("read_public_shop", {
  tenant:id, version,
}, {cache:"force-cache",next:{revalidate:300,tags:[tenantTag(id)]}}));

export const readPublishedLanguages=cache(site=>publicTenantRpc("published_site_languages",{tenant:site}));
