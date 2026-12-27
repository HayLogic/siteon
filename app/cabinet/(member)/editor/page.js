import { CatalogTranslation,LanguagePanel } from "../../../../lib/editor/language-panel";
import { saveCatalogTranslation } from "../../../../lib/editor/translation-actions";
import { FormLegend,FieldMark } from "../../../../lib/forms/labels";
import { ActionForm } from "../../../../lib/forms/feedback";
import CatalogEditor from "../../../../lib/shop/catalog-editor";
import { editorCatalog } from "../../../../lib/shop/catalog";
import { notFound } from "next/navigation";
import { cabinetUrl,cabinetWorkspace } from "../../../../lib/cabinet";
import { records } from "../../../../lib/admin-format";
import { editorPublicUrl } from "../../../../lib/editor/public-url";
import SiteEditor from "../../../../lib/editor/editor";
import { requestChange,requestLanguage } from "./actions";

export default async function Editor({searchParams}) {
  const q=await searchParams;
  const {db,role,workspace}=await cabinetWorkspace(q.workspace);
  if (!workspace || role!=="owner") notFound();
  const sites=records(await db.from("sites").select("id,name,status,theme,subdomain,custom_domain,logo_path,templates(industry,name,blocks_schema)").eq("workspace_id",workspace.id).neq("status","archived").order("name"));
  const site=q.site?sites.find(s=>s.id===q.site):sites[0];
  if (!site && q.site) notFound();
  if (!site) return <p>Խմբագրման համար կայք դեռ չկա։</p>;
  const [allPages,remaining,subscription,languages]=(await Promise.all([
    db.from("pages").select("id,slug,locale,title,seo,revision,blocks").eq("site_id",site.id).order("order").order("id"),
    db.rpc("cabinet_request_quota",{tenant:site.id}),
    db.from("subscriptions").select("plan:plans!subscriptions_plan_id_fkey(limits)").eq("site_id",site.id)
      .in("status",["active","unpaid","suspended"]).limit(1).maybeSingle(),
    db.from("site_languages").select("*").eq("site_id",site.id),
  ])).map(records);
  const pages=allPages.filter(page=>page.locale==="hy" || languages.some(l=>l.locale===page.locale && l.status==="ready"));
  const messages={saved:"Փոփոխությունը պահպանված է։",error:"Չհաջողվեց պահպանել փոփոխությունը։",
    stale:"Սևագիրը փոխվել է։ Թարմացրեք էջը և կրկին փորձեք։",limit:"Այս ամսվա սահմանաչափը սպառվել է։"};
  const page=q.page?pages.find(p=>p.id===q.page):pages[0];
  if (q.page && !page) notFound();
  const shop=await editorCatalog(db,site.id,site.templates.industry);
  return <>
    <a className="text-link" href={cabinetUrl("",workspace.id,site.id)}>← Կաբինետ</a>
    <h1>Խմբագրել կայքը</h1>
    <nav className="cabinet-links" aria-label="Կայքեր">{sites.map(s=><a className="button secondary" key={s.id} href={cabinetUrl("/editor",workspace.id,s.id)}>{s.name}</a>)}</nav>
    {Object.hasOwn(messages,q.status) && <p role={q.status==="saved"?"status":"alert"}>{messages[q.status]}</p>}
    <LanguagePanel languages={languages} request={requestLanguage.bind(null,workspace.id,site.id)}/>
    {shop && languages.filter(l=>l.status==="ready").map(l=><CatalogTranslation key={l.locale} catalog={shop.catalog}
      translation={l.catalog} locale={l.locale} save={saveCatalogTranslation.bind(null,"cabinet",site.id,l.locale)}/>)}
    {shop && <CatalogEditor key={site.id} scope="cabinet" site={site.id} workspace={workspace.id} {...shop}/>}
    {page && <SiteEditor key={page.id} scope="cabinet" site={{languageStatus:Object.fromEntries(languages.map(language=>[language.locale,language.status])),id:site.id,name:site.name,industry:site.templates.industry,industryName:site.templates.name,shop:shop?.catalog,workspaceId:workspace.id,theme:site.theme,status:site.status,logoPath:site.logo_path,publicUrl:await editorPublicUrl(site),flags:subscription?.plan?.limits}}
      page={page} pages={pages} schema={site.templates.blocks_schema}/>}
    <section className="card cabinet-spaced"><h2>Փոփոխության հարցում</h2><p>Այս ամիս մնացել է {remaining} հարցում։</p>
      <ActionForm className="cabinet-form" action={requestChange.bind(null,workspace.id,site.id)}><FormLegend/><label><span className="field-caption">Նկարագրեք փոփոխությունը<FieldMark required/></span><textarea name="message" required maxLength={2000}/></label>
        <button className="button secondary" disabled={!remaining}>Ուղարկել հարցումը</button></ActionForm>
    </section>
  </>;
}
