import { FormLegend,FieldMark,FieldHint } from "../../../../lib/forms/labels";
import { ActionForm } from "../../../../lib/forms/feedback";
import { cabinetUrl,cabinetWorkspace } from "../../../../lib/cabinet";
import { records } from "../../../../lib/admin-format";
import { sourceLabels,upgradeHint } from "../../../../lib/cabinet-crm";
import { crmAction } from "./actions";
import { orderStatuses } from "../../../../lib/shop/model";
import Board from "./board";

export default async function CRM({searchParams}) {
  const q=await searchParams;
  const {db,workspace,role}=await cabinetWorkspace(q.workspace);
  if (!workspace) return <p>Այս հաշվին աշխատանքային տարածք դեռ կցված չէ։</p>;
  const w=workspace.id;
  const [flags,multiPlans]=(await Promise.all([
    db.rpc("cabinet_crm_flags",{workspace:w}),db.rpc("cabinet_multi_plans"),
  ])).map(records);
  if (!flags.crm) return <section className="card"><h1>Հայտեր</h1>{multiPlans && <p>{upgradeHint}</p>}</section>;
  const [stages,leads,contacts,stats]=(await Promise.all([
    db.from("pipeline_stages").select("id,name").eq("workspace_id",w).order("order"),
    db.from("leads").select("id,name,phone,stage_id,source,shop_status,intake").eq("workspace_id",w).order("created_at",{ascending:false}).limit(500),
    flags.crm_contacts?db.from("contacts").select("id,name,phone").eq("workspace_id",w).order("name").limit(200):{data:[]},
    flags.crm_source_stats?db.rpc("cabinet_crm_sources",{workspace:w}):{data:[]},
  ])).map(records);
  const action=crmAction.bind(null,w,null);
  const messages={saved:"Փոփոխությունը պահպանված է։",error:"Գործողությունը չհաջողվեց։",limit:"Օգտատերերի սահմանաչափը լրացել է։",
    mail:"Հրավերի էլ․ փոստը կարգավորված չէ։"};
  return <>
    <a className="text-link" href={cabinetUrl("",w)}>← Կաբինետ</a>
    <h1>Հայտեր</h1>
    {Object.hasOwn(messages,q.status) && <p role={q.status==="saved"?"status":"alert"}>{messages[q.status]}</p>}
    <details className="card"><summary>Ավելացնել հայտ</summary>
      <ActionForm className="cabinet-form" action={action.bind(null,"add")}><FormLegend/>
        <label><span className="field-caption">Անուն<FieldMark required/></span><input name="name" required maxLength={120}/></label>
        <label><span className="field-caption">Հեռախոս<FieldMark required/></span><input name="phone" type="tel" required maxLength={30}/><FieldHint format="phone"/></label>
        <label><span className="field-caption">Էլ․ փոստ<FieldMark/></span><input name="email" type="email" maxLength={254}/><FieldHint format="email"/></label>
        <label><span className="field-caption">Աղբյուր<FieldMark required/></span><select required name="source">{["call","instagram_dm","walk_in"].map(s=><option key={s} value={s}>{sourceLabels[s]}</option>)}</select></label>
        <button className="button primary">Ավելացնել</button>
      </ActionForm>
    </details>
    {leads.some(lead=>lead.source==="shop") && <section className="card">
      <h2>Խանութի պատվերներ</h2>
      <ul>{leads.filter(lead=>lead.source==="shop").map(lead=><li key={lead.id}>
        <a href={cabinetUrl("/crm/"+lead.id,w)}>{lead.intake.number} · {lead.name}</a> · {orderStatuses[lead.shop_status]}
      </li>)}</ul>
    </section>}
    <Board workspace={w} stages={stages} leads={leads.filter(lead=>lead.source!=="shop")}/>
    <div className="cabinet-stack">
      {(flags.crm_contacts || multiPlans) && <section className="card"><h2>Կոնտակտներ</h2>{flags.crm_contacts ?
        <><ul>{contacts.map(c=><li key={c.id}>{c.name} · {c.phone}</li>)}</ul>
        <ActionForm className="cabinet-form" action={action.bind(null,"merge")}><FormLegend/><label><span className="field-caption">Հեռախոս<FieldMark required/></span><input name="phone" type="tel" required/><FieldHint format="phone"/></label>
          <button className="button secondary">Միավորել նույն հեռախոսահամարի գրառումները</button></ActionForm></>:<p>{upgradeHint}</p>}</section>}
      {(flags.crm_source_stats || multiPlans) && <section className="card"><h2>Հայտերն ըստ աղբյուրի</h2>{flags.crm_source_stats ?
        <ul>{stats.map(s=><li key={s.source}>{sourceLabels[s.source] || s.source} · {s.total}</li>)}</ul>:<p>{upgradeHint}</p>}</section>}
      {(flags.crm_export || multiPlans) && <section className="card"><h2>CSV արտահանում</h2>{flags.crm_export?
        <a className="text-link" href={cabinetUrl("/crm/export",w)}>Ներբեռնել հայտերը</a>:<p>{upgradeHint}</p>}</section>}
      {role==="owner" && <section className="card"><h2>Հրավիրել աշխատակցի</h2>
        <p>Փաթեթի օգտատերերի սահմանաչափը՝ {flags.crm_users ?? 0}։</p>
        <ActionForm className="cabinet-form" action={action.bind(null,"invite")}><FormLegend/><label><span className="field-caption">Էլ․ փոստ<FieldMark required/></span><input name="email" type="email" maxLength={254} required/><FieldHint format="email"/></label>
          <button className="button secondary">Հրավիրել</button></ActionForm>
      </section>}
    </div>
  </>;
}
