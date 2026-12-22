import { FormLegend,FieldMark } from "../../../../../lib/forms/labels";
import { ActionForm } from "../../../../../lib/forms/feedback";
import { notFound } from "next/navigation";
import { cabinetUrl,cabinetWorkspace } from "../../../../../lib/cabinet";
import { date,records,uuid } from "../../../../../lib/admin-format";
import { sourceLabels,upgradeHint } from "../../../../../lib/cabinet-crm";
import { OrderDetails } from "../../../../../lib/shop/order-details";
import { setOrderStatus } from "../actions";
import { crmAction } from "../actions";

export default async function Lead({params,searchParams}) {
  const [{id},q]=await Promise.all([params,searchParams]);
  const {db,workspace}=await cabinetWorkspace(q.workspace);
  if (!workspace || !uuid.test(id)) notFound();
  const w=workspace.id;
  const [flags,multiPlans]=(await Promise.all([
    db.rpc("cabinet_crm_flags",{workspace:w}),db.rpc("cabinet_multi_plans"),
  ])).map(records);
  const lead=records(await db.from("leads").select("id,name,phone,email,source,page,utm,intake,tags,shop_status")
    .eq("workspace_id",w).eq("id",id).maybeSingle());
  if (!lead || !flags.crm) notFound();
  const [notes,history,stages,tasks]=(await Promise.all([
    db.from("notes").select("id,text,created_at").eq("lead_id",id).eq("workspace_id",w).order("created_at",{ascending:false}),
    db.rpc("cabinet_lead_history",{workspace:w,lead:id}),
    db.from("pipeline_stages").select("id,name").eq("workspace_id",w),
    flags.crm_reminders?db.from("tasks").select("id,text,due_at,done").eq("workspace_id",w).eq("lead_id",id)
      .eq("kind","reminder").order("due_at"):{data:[]},
  ])).map(records);
  const action=crmAction.bind(null,w,id);
  return <>
    <a className="text-link" href={cabinetUrl("/crm",w)}>← Հայտեր</a><h1>{lead.name}</h1>
    {q.status==="saved" && <p role="status">Փոփոխությունը պահպանված է։</p>}
    {q.status==="error" && <p role="alert">Գործողությունը չհաջողվեց։</p>}
    <div className="cabinet-stack">
      {lead.source==="shop" && <OrderDetails order={lead.intake} status={lead.shop_status} action={setOrderStatus.bind(null,w,id)}/>}
      <section className="card"><h2>Կապ և աղբյուր</h2>
        <p>{lead.phone} {lead.email}</p><p>{sourceLabels[lead.source] || lead.source} · {lead.page || "—"}</p>
        {lead.intake?.message && <p>{lead.intake.message}</p>}
        <dl>{Object.entries(lead.utm||{}).map(([key,value])=><div key={key}><dt>{key}</dt><dd>{String(value)}</dd></div>)}</dl>
      </section>
      <section className="card"><h2>Նշումներ</h2>{notes.map(n=><p key={n.id}>{n.text} · {date(n.created_at,true)}</p>)}
        <ActionForm className="cabinet-form" action={action.bind(null,"note")}><FormLegend/><label><span className="field-caption">Նոր նշում<FieldMark required/></span><textarea required name="text" maxLength={2000}/></label>
          <button className="button secondary">Ավելացնել նշումը</button></ActionForm></section>
      <section className="card"><h2>Պատմություն</h2><ul>{history.map((h,i)=><li key={i}>{date(h.at,true)} · {h.action==="insert"?"Ստեղծվել է":"Փոփոխվել է"}
        {h.stage_id && " · "+(stages.find(s=>s.id===h.stage_id)?.name||"")}</li>)}</ul></section>
      {(flags.crm_tags || multiPlans) && <section className="card"><h2>Պիտակներ</h2>{flags.crm_tags?
        <ActionForm className="cabinet-form" action={action.bind(null,"tags")}><FormLegend/><label><span className="field-caption">Պիտակներ՝ բաժանված ստորակետով<FieldMark/></span><input name="text" maxLength={500} defaultValue={lead.tags.join(", ")}/></label>
          <button className="button secondary">Պահպանել</button></ActionForm>:<p>{upgradeHint}</p>}</section>}
      {(flags.crm_reminders || multiPlans) && <section className="card"><h2>Հիշեցումներ</h2>{flags.crm_reminders?
        <>{tasks.map(task=><div key={task.id}><p>{task.text} · {date(task.due_at,true)}</p>
          {!task.done && <form action={action.bind(null,"complete")}><input type="hidden" name="task" value={task.id}/><button className="button secondary">Ավարտել</button></form>}</div>)}
        <ActionForm className="cabinet-form" action={action.bind(null,"reminder")}><FormLegend/>
          <label><span className="field-caption">Հիշեցում<FieldMark required/></span><input name="text" maxLength={500} required/></label>
          <label><span className="field-caption">Ժամկետ (Երևանի ժամով)<FieldMark required/></span><input name="due" type="datetime-local" required/></label>
          <button className="button secondary">Ավելացնել հիշեցում</button>
        </ActionForm></>:<p>{upgradeHint}</p>}</section>}
    </div>
  </>;
}
