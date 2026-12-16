import { notFound } from "next/navigation";
import { cabinetUrl,cabinetWorkspace } from "../../../../lib/cabinet";
import { records } from "../../../../lib/admin-format";
import { editorPublicUrl } from "../../../../lib/editor/public-url";
import SiteEditor from "../../../../lib/editor/editor";
import { requestChange } from "./actions";

export default async function Editor({searchParams}) {
  const q=await searchParams;
  const {db,role,workspace}=await cabinetWorkspace(q.workspace);
  if (!workspace || role!=="owner") notFound();
  const sites=records(await db.from("sites").select("id,name,status,theme,subdomain,custom_domain,logo_path,templates(blocks_schema)").eq("workspace_id",workspace.id).order("name"));
  const site=q.site?sites.find(s=>s.id===q.site):sites[0];
  if (!site && q.site) notFound();
  if (!site) return <p>Խմբագրման համար կայք դեռ չկա։</p>;
  const [pages,remaining,subscription]=(await Promise.all([
    db.from("pages").select("id,title,revision,blocks").eq("site_id",site.id).order("order"),
    db.rpc("cabinet_request_quota",{tenant:site.id}),
    db.from("subscriptions").select("plan:plans!subscriptions_plan_id_fkey(limits)").eq("site_id",site.id)
      .in("status",["active","unpaid","suspended"]).limit(1).maybeSingle(),
  ])).map(records);
  const messages={saved:"Փոփոխությունը պահպանված է։",error:"Չհաջողվեց պահպանել փոփոխությունը։",
    stale:"Սևագիրը փոխվել է։ Թարմացրեք էջը և կրկին փորձեք։",limit:"Այս ամսվա սահմանաչափը սպառվել է։"};
  const page=q.page?pages.find(p=>p.id===q.page):pages[0];
  if (q.page && !page) notFound();
  return <>
    <a className="text-link" href={cabinetUrl("",workspace.id,site.id)}>← Կաբինետ</a>
    <h1>Խմբագրել կայքը</h1>
    <nav className="cabinet-links" aria-label="Կայքեր">{sites.map(s=><a className="button secondary" key={s.id} href={cabinetUrl("/editor",workspace.id,s.id)}>{s.name}</a>)}</nav>
    {Object.hasOwn(messages,q.status) && <p role={q.status==="saved"?"status":"alert"}>{messages[q.status]}</p>}
    {pages.length>1 && <nav aria-label="Էջեր" className="cabinet-links">{pages.map(p=><a key={p.id} className="button secondary"
      href={cabinetUrl("/editor",workspace.id,site.id)+"&page="+p.id}>{p.title}</a>)}</nav>}
    {page && <SiteEditor key={page.id} scope="cabinet" site={{id:site.id,name:site.name,workspaceId:workspace.id,theme:site.theme,status:site.status,logoPath:site.logo_path,publicUrl:await editorPublicUrl(site),flags:subscription?.plan?.limits}}
      page={page} schema={site.templates.blocks_schema}/>}
    <section className="card cabinet-spaced"><h2>Փոփոխության հարցում</h2><p>Այս ամիս մնացել է {remaining} հարցում։</p>
      <form className="cabinet-form" action={requestChange.bind(null,workspace.id,site.id)}><label>Նկարագրեք փոփոխությունը<textarea name="message" required maxLength={2000}/></label>
        <button className="button secondary" disabled={!remaining}>Ուղարկել հարցումը</button></form>
    </section>
  </>;
}
