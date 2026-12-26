import { industryLabel,readIndustryCatalog } from "../../../../../lib/industry-catalog";
import { FormLegend,FieldMark,FieldHint } from "../../../../../lib/forms/labels";
import { ActionForm } from "../../../../../lib/forms/feedback";
import { requireAdmin } from "../../../../../lib/admin";
import { records } from "../../../../../lib/admin-format";
import { newLead } from "./actions";
import Board from "./board";

export default async function Sales({searchParams}) {
  const { db } = await requireAdmin();
  const {result} = await searchParams;
  const sales = records(await db.from("workspaces").select("id").eq("is_internal",true).eq("is_example",false).single());
  const [stages,leads] = (await Promise.all([
    db.from("pipeline_stages").select("id,name").eq("workspace_id",sales.id).order("order"),
    db.from("leads").select("id,name,phone,email,source,stage_id,utm,intake").eq("workspace_id",sales.id).order("created_at",{ascending:false}).limit(500),
  ])).map(records);
  const catalog=await readIndustryCatalog();
  const displayLeads=leads.map(lead=>lead.intake?.industry?{...lead,intake:{...lead.intake,industry:industryLabel(catalog,lead.intake.industry)}}:lead);
  return <>
    <h1>Վաճառքի հայտեր</h1>
    {result==="saved" && <p role="status">Հայտը պահպանված է։</p>}
    {result==="error" && <p role="alert">Չհաջողվեց ավելացնել հայտը։ Ստուգեք հեռախոսահամարը։</p>}
    <details className="card"><summary>Ավելացնել հայտ</summary>
      <ActionForm className="admin-form" action={newLead}><FormLegend/>
        <label><span className="field-caption">Անուն կամ բիզնես<FieldMark required/></span><input name="name" required maxLength={120}/></label>
        <label><span className="field-caption">Հեռախոս<FieldMark required/></span><input type="tel" name="phone" required maxLength={30}/><FieldHint format="phone"/></label>
        <label><span className="field-caption">Էլ․ փոստ<FieldMark/></span><input type="email" name="email" maxLength={254}/><FieldHint format="email"/></label>
        <button className="button primary">Պահպանել հայտը</button>
      </ActionForm>
    </details>
    <Board stages={stages} leads={displayLeads} />
  </>;
}
