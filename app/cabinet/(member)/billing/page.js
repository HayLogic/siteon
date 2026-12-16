import { cabinetUrl,cabinetWorkspace } from "../../../../lib/cabinet";
import { amd,date,paymentStatuses,records } from "../../../../lib/admin-format";
import { schedulePlan } from "./actions";

function InvoiceList({entries,empty}) {
  if (!entries.length) return <p>{empty}</p>;
  return <ul className="cabinet-items">{entries.map(item=>{
    const invoice=URL.parse(item.invoice_url||"");
    return <li key={item.id}>
      <strong>{amd(item.amount)} · {paymentStatuses[item.status]}</strong>
      <p>{item.status==="paid"?"Վճարվել է":"Վճարման ժամկետը"}՝ {date(item.paid_at||item.due_at)}</p>
      {invoice?.protocol==="https:" && <a className="text-link" href={invoice.href}>Բացել հաշիվը →</a>}
    </li>;
  })}</ul>;
}

export default async function Billing({searchParams}) {
  const q=await searchParams;
  const {db,workspace,role}=await cabinetWorkspace(q.workspace);
  if (!workspace) return <p>Այս հաշվին աշխատանքային տարածք դեռ կցված չէ։</p>;
  const w=workspace.id;
  const multiPlans=records(await db.rpc("cabinet_multi_plans"));
  const [subscriptions,plans,invoices,history]=(await Promise.all([
    db.from("subscriptions").select("id,site_id,status,plan_id,pending_plan_id,pending_plan_at,contract_end,next_charge_at,price_amd,plan:plans!subscriptions_plan_id_fkey(name),sites(name)")
      .eq("workspace_id",w).order("created_at",{ascending:false}),
    multiPlans?db.from("plans").select("id,name,price_amd,limits").order("price_amd"):{data:[]},
    db.from("payments").select("id,amount,status,due_at,paid_at,invoice_url").eq("workspace_id",w)
      .neq("status","paid").order("due_at",{ascending:false}).limit(100),
    db.from("payments").select("id,amount,status,due_at,paid_at,invoice_url").eq("workspace_id",w)
      .eq("status","paid").order("paid_at",{ascending:false}).limit(100),
  ])).map(records);
  return <>
    <a className="text-link" href={cabinetUrl("",w)}>← Կաբինետ</a>
    <h1>Վճարումներ և պայմանագիր</h1>
    {q.status==="saved" && <p role="status">Փոփոխությունը պահպանված է հաջորդ գանձման համար։</p>}
    {q.status==="error" && <p role="alert">Չհաջողվեց փոխել փաթեթը։</p>}
    <div className="cabinet-stack">
      {subscriptions.length?subscriptions.map(s=><section className="card" key={s.id}>
        <h2>{s.sites?.name || s.plan?.name}</h2>
        <p>Փաթեթ՝ {s.plan?.name || "—"} · {amd(s.price_amd)}</p>
        <p>Պայմանագրի ավարտը՝ {date(s.contract_end)}</p><p>Հաջորդ գանձումը՝ {date(s.next_charge_at)}</p>
        {multiPlans && s.pending_plan_at && <p>Նոր փաթեթը՝ {plans.find(p=>p.id===s.pending_plan_id)?.name} · {date(s.pending_plan_at)}</p>}
        {multiPlans && role==="owner" && s.next_charge_at && ["active","unpaid","suspended"].includes(s.status) &&
          <form className="cabinet-form" action={schedulePlan.bind(null,w,s.id)}>
            <label>Փաթեթ հաջորդ գանձման համար<select name="plan" defaultValue={s.pending_plan_id||s.plan_id}>
              {plans.filter(p=>!s.site_id || Number(p.limits?.pages)>0).map(p=><option value={p.id} key={p.id}>{p.name} · {amd(p.price_amd)}</option>)}</select></label>
            <button className="button secondary">Փոխել փաթեթը</button>
          </form>}
      </section>):<p>Բաժանորդագրություն դեռ չկա։</p>}
      <section className="card"><h2>Հաշիվներ</h2><InvoiceList entries={invoices} empty="Հաշիվներ չկան։"/></section>
      <section className="card"><h2>Վճարումների պատմություն</h2><InvoiceList entries={history} empty="Վճարումներ չկան։"/></section>
    </div>
  </>;
}
