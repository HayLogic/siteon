import SiteOnLogo from "../../../siteon-logo";
import { InvoiceLines } from "../../../invoice-lines";
import copy from "../../../copy.json";
import { FormLegend,FieldMark } from "../../../../lib/forms/labels";
import { ActionForm } from "../../../../lib/forms/feedback";
import { cabinetUrl,cabinetWorkspace } from "../../../../lib/cabinet";
import { amd,date,paymentStatuses,records } from "../../../../lib/admin-format";
import { billingPeriod,periodLabel } from "../../../../lib/billing-period";
import BillingSchedule from "../../../billing-schedule";
import PaymentInstructions from "../../../payment-instructions";
import { schedulePlan,submitPayment } from "./actions";

function InvoiceList({entries,empty,workspace,methods}) {
  if (!entries.length) return <p>{empty}</p>;
  return <ul className="cabinet-items">{entries.map(item=>{
    const invoice=URL.parse(item.invoice_url||"");
    const latest=item.payment_reviews?.reduce((last,review)=>!last || last.created_at<review.created_at?review:last,null);
    return <li key={item.id}>
      <SiteOnLogo compact/>
      <strong>{amd(item.amount)} · {paymentStatuses[item.status]}</strong>
      <InvoiceLines invoice={item}/>
      <p>{item.status==="paid"?"Վճարվել է":"Վճարման ժամկետը"}՝ {date(item.paid_at||item.due_at)}</p>
      {item.period_start && <p>Սպասարկման շրջանը՝ {periodLabel(item.period_start,item.period_end)}</p>}
      <p>Հաշվի կոդը՝ {item.reference_code}</p>
      {item.status==="pending" && <>
        <details><summary>Փոխանցման տվյալներ</summary><PaymentInstructions reference={item.reference_code} methods={methods}/></details>
        {latest?.status==="awaiting"?<p>Սպասում է հաստատման։</p>:<>
          {latest?.status==="rejected" && <p>Վճարումը չի հաստատվել։ Պատճառը՝ {latest.reason}</p>}
          <ActionForm className="cabinet-form" action={submitPayment.bind(null,workspace,item.id)}><FormLegend/>
            <label><span className="field-caption">Անդորրագիր (JPEG, PNG, WebP կամ PDF, մինչև 5 ՄԲ)
              <FieldMark/></span><input type="file" name="receipt" accept="image/jpeg,image/png,image/webp,application/pdf"/>
            </label>
            <button className="button secondary">Ես վճարել եմ</button>
          </ActionForm>
        </>}
      </>}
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
  const [subscriptions,plans,invoices,history,methods]=(await Promise.all([
    db.from("subscriptions").select("id,site_id,status,plan_id,pending_plan_id,pending_plan_at,contract_end,next_charge_at,billing_anchor_day,postpaid,price_amd,plan:plans!subscriptions_plan_id_fkey(name),sites(name)")
      .eq("workspace_id",w).order("created_at",{ascending:false}),
    multiPlans?db.from("plans").select("id,name,price_amd,limits").order("price_amd"):{data:[]},
    db.from("payments").select("id,amount,status,line_items,due_at,paid_at,period_start,period_end,invoice_url,reference_code,payment_reviews(status,reason,created_at)").eq("workspace_id",w)
      .neq("status","paid").order("due_at",{ascending:false}).limit(100),
    db.from("payments").select("id,amount,status,line_items,due_at,paid_at,period_start,period_end,invoice_url,reference_code").eq("workspace_id",w)
      .eq("status","paid").order("paid_at",{ascending:false}).limit(100),
    db.rpc("cabinet_transfer_settings",{workspace:w}),
  ])).map(records);
  const forecasts=new Map(await Promise.all(subscriptions.filter(s=>s.next_charge_at && role==="owner")
    .map(async s=>[s.id,records(await db.rpc("next_subscription_invoice",{subscription:s.id}))])));
  return <>
    <a className="text-link" href={cabinetUrl("",w)}>← Կաբինետ</a>
    <h1>Վճարումներ և պայմանագիր</h1>
    <p>{copy.offer.paymentTiming}</p>
    {q.status==="saved" && <p role="status">Փոփոխությունը պահպանված է հաջորդ գանձման համար։</p>}
    {q.status==="error" && <p role="alert">Չհաջողվեց փոխել փաթեթը։</p>}
    {q.payment==="submitted" && <p role="status">Տվյալներն ուղարկվել են։ Հաշիվը կթարմացվի հաստատումից հետո։</p>}
    {q.payment==="error" && <p role="alert">Չհաջողվեց ուղարկել։ Ստուգեք հաշվի կարգավիճակը կամ կրկին փորձեք։</p>}
    {q.payment==="file" && <p role="alert">Ընտրեք մինչև 5 ՄԲ չափով JPEG, PNG, WebP կամ PDF ֆայլ։</p>}
    <div className="cabinet-stack">
      {subscriptions.length?subscriptions.map(s=><section className="card" key={s.id}>
        <h2>{s.sites?.name || s.plan?.name}</h2>
        <p>Փաթեթ՝ {s.plan?.name || "—"} · {amd(s.price_amd)}</p>
        <p>Պայմանագրի ավարտը՝ {date(s.contract_end)}</p><BillingSchedule subscription={s}/>
        {!billingPeriod(s)?.upcoming && <InvoiceLines invoice={forecasts.get(s.id)}/>}
        {billingPeriod(s)?.upcoming && ["active","unpaid","suspended"].includes(s.status) && <section aria-label="Առաջիկա վճարում">
          <h3>Առաջիկա վճարում՝ {amd(forecasts.get(s.id)?.amount ?? s.price_amd)}</h3>
          <p>Վճարեք հաշիվը ստանալուց հետո։ Հաշվի կոդը կհայտնվի կաբինետում։</p>
          <InvoiceLines invoice={forecasts.get(s.id)}/>
          <PaymentInstructions methods={methods}/>
        </section>}
        {multiPlans && s.pending_plan_at && <p>Նոր փաթեթը՝ {plans.find(p=>p.id===s.pending_plan_id)?.name} · {date(s.pending_plan_at)}</p>}
        {multiPlans && role==="owner" && s.next_charge_at && ["active","unpaid","suspended"].includes(s.status) &&
          <ActionForm className="cabinet-form" action={schedulePlan.bind(null,w,s.id)}><FormLegend/>
            <label><span className="field-caption">Փաթեթ հաջորդ գանձման համար<FieldMark required/></span><select required name="plan" defaultValue={s.pending_plan_id||s.plan_id}>
              {plans.filter(p=>!s.site_id || Number(p.limits?.pages)>0).map(p=><option value={p.id} key={p.id}>{p.name} · {amd(p.price_amd)}</option>)}</select></label>
            <button className="button secondary">Փոխել փաթեթը</button>
          </ActionForm>}
      </section>):<p>Բաժանորդագրություն դեռ չկա։</p>}
      <section className="card"><h2>Հաշիվներ</h2><InvoiceList workspace={w} methods={methods} entries={invoices} empty="Հաշիվներ չկան։"/></section>
      <section className="card"><h2>Վճարումների պատմություն</h2><InvoiceList entries={history} empty="Վճարումներ չկան։"/></section>
    </div>
  </>;
}
