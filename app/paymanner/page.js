import { notFound } from "next/navigation";
import { publicTenantRpc } from "../../lib/tenant/published";
import { marketingMetadata } from "../marketing-seo";

export const metadata=marketingMetadata("/terms","Պայմանագիր","siteon.am-ի սպասարկման պայմանագիրը։");

import RouteShell from "../route-shell";

export default async function Terms({searchParams}) {
  const {v}=await searchParams;
  if (v!==undefined && (typeof v!=="string" || !/^[A-Za-z0-9._-]{1,40}$/.test(v))) notFound();
  const contract=await publicTenantRpc("onboarding_contract",{requested:v||null});
  if (!contract && v) notFound();
  return <RouteShell title="Պայմանագիր">
    {contract?<section className="card"><h2>Տարբերակ {contract.version}</h2><p style={{whiteSpace:"pre-wrap"}}>{contract.body}</p></section>:
      <p>Պայմանագիրը դեռ հրապարակված չէ։</p>}
  </RouteShell>;
}
