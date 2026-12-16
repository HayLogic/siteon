import { headers } from "next/headers";
import { canonicalOrigin } from "../tenant/seo";

export async function editorPublicUrl(site) {
  const host=(await headers()).get("host") || "";
  const local=/^(?:app\.|www\.)?localhost(:[0-9]+)?$/i.exec(host);
  return local && (process.env.SITEON_LOCAL_HOSTS==="1" || process.env.NODE_ENV==="development")
    ? `http://${site.subdomain}.localhost${local[1] || ""}/`
    : canonicalOrigin({subdomain:site.subdomain,customDomain:site.custom_domain})+"/";
}
