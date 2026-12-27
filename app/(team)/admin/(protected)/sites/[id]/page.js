import { CatalogTranslation,LanguagePanel } from "../../../../../../lib/editor/language-panel";
import { saveCatalogTranslation } from "../../../../../../lib/editor/translation-actions";
import { ActionForm } from "../../../../../../lib/forms/feedback";
import { FieldMark,FormLegend,FieldHint } from "../../../../../../lib/forms/labels";
import CatalogEditor from "../../../../../../lib/shop/catalog-editor";
import { editorCatalog } from "../../../../../../lib/shop/catalog";
import { notFound } from "next/navigation";
import { requireAdmin } from "../../../../../../lib/admin";
import { date, records, siteStatuses, uuid } from "../../../../../../lib/admin-format";
import { changeSite,sendForReview,changeLanguage } from "../actions";
import { editorPublicUrl } from "../../../../../../lib/editor/public-url";
import SiteEditor from "../../../../../../lib/editor/editor";

export default async function Site({ params, searchParams }) {
  const { db,role } = await requireAdmin();
  const { id } = await params;
  const { result,restored,page:requested } = await searchParams;
  if (!uuid.test(id)) notFound();
  const site = records(await db.from("sites").select("*,templates(name,industry,blocks_schema)").eq("id",id).maybeSingle());
  if (!site) notFound();
  if (site.status==="archived") return <>
    <a className="text-link" href={`/admin/clients/${site.workspace_id}`}>← Հաճախորդի տվյալներ</a>
    <h1>{site.name}</h1><p>{siteStatuses.archived}</p>
  </>;
  const [allPages,versions,intakes,subscription,languages,rate] = (await Promise.all([
    db.from("pages").select("id,slug,locale,title,seo,blocks,revision").eq("site_id",id).order("order").order("id"),
    db.from("site_versions").select("id,created_at").eq("site_id",id).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(10),
    db.from("leads").select("id,name,phone,email,intake,workspaces!inner(is_internal,is_example)")
      .eq("source","form").eq("workspaces.is_internal",true).eq("workspaces.is_example",false).order("created_at",{ascending:false}).limit(30),
    db.from("subscriptions").select("plan:plans!subscriptions_plan_id_fkey(limits)").eq("site_id",id)
      .in("status",["active","unpaid","suspended"]).limit(1).maybeSingle(),
    db.from("site_languages").select("*").eq("site_id",id),
    db.rpc("language_addon_rate"),
  ])).map(records);
  const pages=allPages.filter(page=>page.locale==="hy" || languages.some(l=>l.locale===page.locale && l.status!=="disabled"));
  const home = requested?pages.find(p=>p.id===requested):pages.find(p=>p.slug==="") || pages[0];
  if (requested && !home) notFound();

  const shop=await editorCatalog(db,id,site.templates.industry);
  const onboarding=records(await db.rpc("onboarding_progress",{client:site.workspace_id}));
  return <>
    <a className="text-link" href={`/admin/clients/${site.workspace_id}`}>← Հաճախորդի տվյալներ</a>
    <h1>{site.name}</h1><p>{site.templates.name} · {site.subdomain}.siteon.am · {siteStatuses[site.status]}</p>
    {result === "saved" && <p role="status">Փոփոխությունը պահպանված է։</p>}
    {result === "error" && <p role="alert">Չհաջողվեց կատարել գործողությունը։</p>}
    <div className="admin-inline">
      {site.status==="draft" && !site.published_at && versions.length===0 &&
        <form action={changeSite.bind(null,id,"archive")}><button className="button secondary">Արխիվացնել սևագիրը</button></form>}
      {site.published_at && <form action={changeSite.bind(null,id,site.status==="suspended"?"unsuspend":"suspend")}><button className="button secondary">{site.status==="suspended"?"Վերագործարկել":"Կասեցնել"}</button></form>}
    </div>
    {onboarding?.site===id && !onboarding.published && onboarding.stage>=2 && onboarding.stage<4 && <section className="card">
      <ActionForm className="admin-form" action={sendForReview.bind(null,id)}>
        <FormLegend/><label>Ենթադոմեն<FieldMark required/><input name="subdomain" defaultValue={site.subdomain} required maxLength={63}/><FieldHint format="subdomain"/></label>
        <button className="button primary">Ուղարկել կայքը հաստատման</button>
      </ActionForm>
    </section>}
    <LanguagePanel languages={languages} rate={rate} admin manage={changeLanguage.bind(null,id)}/>
    {shop && languages.filter(l=>l.status!=="disabled").map(l=><CatalogTranslation key={l.locale} catalog={shop.catalog}
      translation={l.catalog} locale={l.locale} save={saveCatalogTranslation.bind(null,"admin",id,l.locale)}/>)}
    {shop && <CatalogEditor key={id} scope="admin" site={id} workspace={site.workspace_id} {...shop}/>}
    {home && <SiteEditor key={home.id+`:${restored||""}`} scope="admin"
      site={{languageStatus:Object.fromEntries(languages.map(language=>[language.locale,language.status])),id,name:site.name,industry:site.templates.industry,industryName:site.templates.name,shop:shop?.catalog,workspaceId:site.workspace_id,theme:site.theme,status:site.status,logoPath:site.logo_path,publicUrl:await editorPublicUrl(site),flags:subscription?.plan?.limits}} page={home} pages={pages}
      schema={site.templates.blocks_schema} emergency={role==="superadmin"} intakes={intakes} />}
    <section className="card admin-versions"><h2>Հրապարակված տարբերակներ</h2>
      {versions.length ? <ul className="admin-items">{versions.map(version=><li key={version.id}>
        <form className="admin-inline" action={changeSite.bind(null,id,"restore")}>
          <input type="hidden" name="version" value={version.id} /><span>{date(version.created_at,true)}</span><button className="button secondary">Վերականգնել սևագրում</button>
        </form>
      </li>)}</ul> : <p>Հրապարակված տարբերակներ չկան։</p>}
    </section>
  </>;
}
