import { requireAdmin } from "../../../../../lib/admin";
import { records, siteStatuses } from "../../../../../lib/admin-format";

export default async function Sites() {
  const { db } = await requireAdmin();
  const sites = records(await db.from("sites").select("id,name,subdomain,status,workspaces(name)").order("created_at",{ascending:false}).limit(100));
  return <><h1>Կայքեր</h1>
    <a className="text-link" href="/admin/clients">Ընտրել հաճախորդ</a>
    <div className="admin-grid">{sites.map(site=><article className="card" key={site.id}>
      <h2><a href={`/admin/sites/${site.id}`}>{site.name}</a></h2>
      <p>{site.workspaces.name} · {site.subdomain}.siteon.am</p><span className={`admin-state state-${site.status}`}>{siteStatuses[site.status]}</span>
    </article>)}</div>
    {sites.length===0 && <p>Կայքեր չկան։ Ընտրեք հաճախորդ և ստեղծեք կայք։</p>}
  </>;
}
