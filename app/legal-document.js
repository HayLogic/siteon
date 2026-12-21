import { notFound } from "next/navigation";
import { publicTenantRpc } from "../lib/tenant/published";
import RouteShell from "./route-shell";

export default async function LegalDocument({searchParams,rpc,title,placeholder}) {
  const {v}=await searchParams;
  if (v!==undefined && (typeof v!=="string" || !/^[A-Za-z0-9._-]{1,40}$/.test(v))) notFound();
  const document=await publicTenantRpc(rpc,{requested:v || null});
  if (!document && v) notFound();
  return <RouteShell title={title}>
    {document?<article className="card legal-document">
      <h2>Տարբերակ {document.version}</h2>
      <time dateTime={document.published_at}>{new Intl.DateTimeFormat("hy-AM",{dateStyle:"long",timeZone:"Asia/Yerevan"}).format(new Date(document.published_at))}</time>
      <p>{document.body}</p>
    </article>:<p>{placeholder}</p>}
  </RouteShell>;
}
