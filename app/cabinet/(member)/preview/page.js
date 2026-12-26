import { notFound } from "next/navigation";
import { cabinetUrl,cabinetWorkspace } from "../../../../lib/cabinet";
import { records } from "../../../../lib/admin-format";
import { TenantSite } from "../../../../lib/tenant/blocks";
import { FormLegend,FieldMark } from "../../../../lib/forms/labels";
import { ActionForm } from "../../../../lib/forms/feedback";
import { reviewSite } from "../onboarding-actions";

export default async function Preview({searchParams}) {
  const query=await searchParams;
  const {db,workspace,role}=await cabinetWorkspace(query.workspace);
  if (!workspace || role!=="owner") notFound();
  const progress=records(await db.rpc("onboarding_progress",{client:workspace.id}));
  if (progress?.stage!==3 || !progress.site || progress.published) notFound();
  const id=progress.site;
  const [site,pages]=await Promise.all([
    db.from("sites").select("name,theme,logo_path,templates(industry)").eq("id",id).single(),
    db.from("pages").select("slug,locale,title,blocks").eq("site_id",id).order("order"),
  ]).then(results=>results.map(records));
  const page=pages.find(entry=>entry.slug===(query.page || "") && entry.locale==="hy");
  if (!page) notFound();
  const shop=site.templates.industry==="shop"?records(await db.from("shop_catalogs")
    .select("products,categories").eq("site_id",id).maybeSingle()):null;
  const back=cabinetUrl("",workspace.id,id);
  return <>
    <a href={back}>← Կաբինետ</a>
    <h1>Կայքի նախադիտում</h1>
    <nav className="cabinet-links" aria-label="Նախադիտման էջեր">{pages.filter(entry=>entry.locale==="hy").map(entry=>
      <a key={entry.slug} aria-current={entry.slug===page.slug?"page":undefined}
        href={cabinetUrl("/preview",workspace.id)+"&page="+encodeURIComponent(entry.slug)}>{entry.title}</a>)}</nav>
    <div inert><TenantSite site={{...site,industry:site.templates.industry,workspaceId:workspace.id,logoPath:site.logo_path,pages,shop}} page={page} preview/></div>
    <ActionForm action={reviewSite.bind(null,workspace.id,id,false)}><button className="button primary">Հաստատել և հրապարակել</button></ActionForm>
    <details className="card"><summary>Գրել փոփոխություն</summary>
      <ActionForm className="cabinet-form" action={reviewSite.bind(null,workspace.id,id,true)}>
        <FormLegend/><label>Փոփոխության նկարագրություն<FieldMark required/><textarea name="message" required maxLength={2000}/></label>
        <button className="button secondary">Ուղարկել փոփոխությունը</button>
      </ActionForm>
    </details>
  </>;
}
