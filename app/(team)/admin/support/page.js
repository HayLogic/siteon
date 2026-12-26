import { redirect } from "next/navigation";
import { teamSession } from "../../../../lib/admin";
import { industryLabel,readIndustryCatalog } from "../../../../lib/industry-catalog";
import { clientStatuses,date,records,siteStatuses } from "../../../../lib/admin-format";
import { endSupport } from "./actions";

export default async function Support({searchParams}) {
  const session = await teamSession();
  if (!session?.verified) redirect("/admin/login");
  const {db} = session;
  const support = records(await db.rpc("current_support_session"));
  if (!support) redirect("/admin");
  const {result} = await searchParams;
  const [workspace,sites,requests] = (await Promise.all([
    db.from("workspaces").select("id,name,industry,phone,address,status").eq("id",support.workspace_id).single(),
    db.from("sites").select("id,name,subdomain,status").eq("workspace_id",support.workspace_id).order("name"),
    db.from("change_requests").select("id,text,sla_due_at").eq("workspace_id",support.workspace_id).order("created_at",{ascending:false}).limit(20),
  ])).map(records);

  const catalog=await readIndustryCatalog();
  return <main className="wrap admin-main">
    <aside className="admin-support-banner" aria-label="Աջակցության դիտում">
      <div><strong>Դիտում եք որպես հաճախորդ՝ {support.target_name}</strong>
        <p>Միայն դիտման համար։ Ավարտը՝ {date(support.expires_at,true)}։</p></div>
      <form action={endSupport.bind(null,support.workspace_id)}><button className="button secondary">Ավարտել դիտումը</button></form>
    </aside>
    {result==="error" && <p role="alert">Չհաջողվեց ավարտել դիտումը։ Կրկին փորձեք։</p>}
    <h1>{workspace.name}</h1>
    <div className="admin-grid">
      <section className="card"><h2>Բիզնեսի տվյալներ</h2>
        <dl className="admin-data">{[["Ոլորտ",industryLabel(catalog,workspace.industry)],["Հեռախոս",workspace.phone],["Հասցե",workspace.address],["Կարգավիճակ",clientStatuses[workspace.status]]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value||"—"}</dd></div>)}</dl>
      </section>
      <section className="card"><h2>Կայքեր</h2>{sites.length?
        <ul className="admin-items">{sites.map(site=><li key={site.id}><strong>{site.name}</strong><p>{site.subdomain}.siteon.am · {siteStatuses[site.status]}</p></li>)}</ul>:<p>Կայքեր չկան։</p>}</section>
      <section className="card"><h2>Փոփոխության հարցումներ</h2>{requests.length?
        <ul className="admin-items">{requests.map(item=><li key={item.id}>{item.text} · {date(item.sla_due_at,true)}</li>)}</ul>:<p>Հարցումներ չկան։</p>}</section>
    </div>
  </main>;
}
