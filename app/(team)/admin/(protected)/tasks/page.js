import { FormLegend,FieldMark } from "../../../../../lib/forms/labels";
import { ActionForm } from "../../../../../lib/forms/feedback";
import { requireAdmin } from "../../../../../lib/admin";
import { date, records, requestStatuses, uuid } from "../../../../../lib/admin-format";
import { addBuildTask, updateWorkItem } from "./actions";

const statuses = { build:{open:"Բաց",done:"Կատարված"}, request:requestStatuses };

export default async function Tasks({searchParams}) {
  const {db} = await requireAdmin();
  const {manager:requested,result} = await searchParams;
  const manager = uuid.test(requested) ? requested : "";
  let builds = db.from("tasks").select("id,text,kind,done,due_at,manager_id,workspaces(id,name)")
    .in("kind",["build_site","cabinet_publish","cabinet_billing","payment_review","confirm_handover"]).order("done").order("due_at",{nullsFirst:false}).limit(100);
  let requests = db.from("change_requests").select("id,text,status,sla_due_at,manager_id,workspaces(id,name)")
    .order("sla_due_at",{nullsFirst:false}).limit(100);
  if (manager) { builds=builds.eq("manager_id",manager); requests=requests.eq("manager_id",manager); }

  const [team,clients,buildRows,requestRows] = (await Promise.all([
    db.from("users").select("id,name").in("role",["superadmin","manager"]).order("name"),
    db.from("workspaces").select("id,name").eq("is_internal",false).neq("status","ended").order("name"),
    builds,requests,
  ])).map(records);

  const queue = [
    ...buildRows.map(row=>({...row,type:"build",status:row.done?"done":"open"})),
    ...requestRows.map(row=>({...row,type:"request",due_at:row.sla_due_at})),
  ].sort((a,b)=>{
    const done = v=>["done","closed"].includes(v.status);
    return Number(done(a))-Number(done(b)) || (a.due_at||"z").localeCompare(b.due_at||"z");
  });
  const now = Date.now();

  return <>
    <h1>Աշխատանքների հերթ</h1>
    {result === "saved" && <p role="status">Փոփոխությունը պահպանված է։</p>}
    {result === "error" && <p role="alert">Չհաջողվեց պահպանել փոփոխությունը։</p>}
    <details className="card"><summary>Ավելացնել կայքի կառուցման առաջադրանք</summary>
      <ActionForm className="admin-form" action={addBuildTask}><FormLegend/>
        <label><span className="field-caption">Հաճախորդ<FieldMark required/></span><select name="client" required>{clients.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label><span className="field-caption">Առաջադրանք<FieldMark required/></span><input name="summary" maxLength={500} required /></label>
        <label><span className="field-caption">Մենեջեր<FieldMark/></span><select name="manager"><option value="">Չնշանակված</option>{team.map(u=><option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
        <label><span className="field-caption">Վերջնաժամկետ (Երևանի ժամով)<FieldMark required/></span><input name="due" type="datetime-local" required /></label>
        <button className="button primary">Ավելացնել առաջադրանք</button>
      </ActionForm>
    </details>
    <form className="admin-filters" action="/admin/tasks"><FormLegend/><label><span className="field-caption">Զտել ըստ մենեջերի<FieldMark/></span><select name="manager" defaultValue={manager}><option value="">Բոլորը</option>{team.map(u=><option key={u.id} value={u.id}>{u.name}</option>)}</select></label><button className="button secondary">Զտել</button></form>
    <div className="admin-grid">{queue.map(item=>{
      const overdue = item.due_at && Date.parse(item.due_at)<now && !["done","closed"].includes(item.status);
      return <article key={`${item.type}:${item.id}`} className={`card${overdue?" admin-overdue":""}`}>
        <h2>{item.text}</h2>
        <p>{item.type==="build"?(item.kind==="cabinet_publish"?"Հաճախորդի հրապարակում":item.kind==="cabinet_billing"?"Փաթեթի փոփոխություն":item.kind==="payment_review"?"Վճարման ստուգում":item.kind==="confirm_handover"?"Կայքի հանձնում":"Կայքի կառուցում"):"Փոփոխության հարցում"} · <a href={`/admin/clients/${item.workspaces.id}`}>{item.workspaces.name}</a></p>
        <p>{team.find(u=>u.id===item.manager_id)?.name || "Չնշանակված"} · {date(item.due_at,true)}</p>
        {overdue && <strong className="admin-overdue-label">Ժամկետանց</strong>}
        {item.kind==="payment_review" ? <a className="text-link" href="/admin/billing?status=awaiting">Բացել վճարումները →</a> : item.kind==="confirm_handover" ?
          <a className="text-link" href={`/admin/clients/${item.workspaces.id}`}>Բացել հաճախորդի էջը →</a> :
        <ActionForm className="admin-form" action={updateWorkItem.bind(null,item.id,item.type,manager)}><FormLegend/>
          <label><span className="field-caption">Կարգավիճակ<FieldMark required/></span><select required name="status" defaultValue={item.status}>{Object.entries(statuses[item.type]).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
          <button className="button secondary">Պահպանել</button>
        </ActionForm>}
      </article>;
    })}</div>
    {!queue.length && <p>Առաջադրանքներ չկան։</p>}
  </>;
}
