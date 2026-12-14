import { notFound } from "next/navigation";
import { requireAdmin } from "../../../../../../lib/admin";
import { date, records, siteStatuses, uuid } from "../../../../../../lib/admin-format";
import { changeSite } from "../actions";
import Editor from "../editor";

export default async function Site({ params, searchParams }) {
  const { db } = await requireAdmin();
  const { id } = await params;
  const { result } = await searchParams;
  if (!uuid.test(id)) notFound();
  const site = records(await db.from("sites").select("*,templates(name)").eq("id",id).maybeSingle());
  if (!site) notFound();
  const [pages,versions] = (await Promise.all([
    db.from("pages").select("id,slug,blocks,revision").eq("site_id",id).order("order"),
    db.from("site_versions").select("id,created_at").eq("site_id",id).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(10),
  ])).map(records);
  const home = pages.find(p=>p.slug==="") || pages[0];

  return <>
    <a className="text-link" href={`/admin/clients/${site.workspace_id}`}>← Հաճախորդի տվյալներ</a>
    <h1>{site.name}</h1><p>{site.templates.name} · {site.subdomain}.siteon.am · {siteStatuses[site.status]}</p>
    {result === "saved" && <p role="status">Փոփոխությունը պահպանված է։</p>}
    {result === "error" && <p role="alert">Չհաջողվեց կատարել գործողությունը։</p>}
    <div className="admin-inline">
      {site.status !== "suspended" && <form action={changeSite.bind(null,id,"publish")}><button className="button primary">Հրապարակել պահպանված սևագիրը</button></form>}
      <form action={changeSite.bind(null,id,site.status==="suspended"?"unsuspend":"suspend")}><button className="button secondary">{site.status==="suspended"?"Վերագործարկել":"Կասեցնել"}</button></form>
    </div>
    {home && <Editor key={home.id+`:${home.revision}:${result||""}`} site={id} page={home.id} initialRevision={home.revision} initialBlocks={home.blocks} />}
    <section className="card admin-versions"><h2>Հրապարակված տարբերակներ</h2>
      {versions.length ? <ul className="admin-items">{versions.map(version=><li key={version.id}>
        <form className="admin-inline" action={changeSite.bind(null,id,"restore")}>
          <input type="hidden" name="version" value={version.id} /><span>{date(version.created_at,true)}</span><button className="button secondary">Վերականգնել սևագրում</button>
        </form>
      </li>)}</ul> : <p>Հրապարակված տարբերակներ չկան։</p>}
    </section>
  </>;
}
