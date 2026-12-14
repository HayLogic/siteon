import { requireAdmin } from "../../../../../lib/admin";
import { records } from "../../../../../lib/admin-format";
import { newLead } from "./actions";
import Board from "./board";

export default async function Sales({searchParams}) {
  const { db } = await requireAdmin();
  const {result} = await searchParams;
  const sales = records(await db.from("workspaces").select("id").eq("is_internal",true).single());
  const [stages,leads] = (await Promise.all([
    db.from("pipeline_stages").select("id,name").eq("workspace_id",sales.id).order("order"),
    db.from("leads").select("id,name,phone,email,source,stage_id,utm,intake").eq("workspace_id",sales.id).order("created_at",{ascending:false}).limit(500),
  ])).map(records);
  return <>
    <h1>Վաճառքի հայտեր</h1>
    {result==="saved" && <p role="status">Հայտը պահպանված է։</p>}
    {result==="error" && <p role="alert">Չհաջողվեց ավելացնել հայտը։ Ստուգեք հեռախոսահամարը։</p>}
    <details className="card"><summary>Ավելացնել հայտ</summary>
      <form className="admin-form" action={newLead}>
        <label>Անուն կամ բիզնես<input name="name" required maxLength={120}/></label>
        <label>Հեռախոս<input type="tel" name="phone" required maxLength={30}/></label>
        <label>Էլ․ փոստ<input type="email" name="email" maxLength={254}/></label>
        <button className="button primary">Պահպանել հայտը</button>
      </form>
    </details>
    <Board stages={stages} leads={leads} />
  </>;
}
