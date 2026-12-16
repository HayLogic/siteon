import { requireAdmin } from "../../../../lib/admin";
import { amd,records } from "../../../../lib/admin-format";
import { InvoiceCards } from "./billing/invoices";

export default async function AdminHome({searchParams}) {
  const {db} = await requireAdmin();
  const {test} = await searchParams;
  const includeTest = test==="1";
  let unpaid = db.from("payments").select("id,workspace_id,amount,status,due_at,workspaces!inner(name,is_internal,is_test)")
    .eq("status","pending").eq("workspaces.is_internal",false).order("due_at").limit(20);
  if (!includeTest) unpaid = unpaid.eq("workspaces.is_test",false);
  const [metrics,invoices] = (await Promise.all([db.rpc("get_admin_metrics",{include_test:includeTest}),unpaid])).map(records);
  const planCount = metrics.plans.reduce((sum,plan)=>sum+plan.count,0);

  return <>
    <h1>Կառավարման վահանակ</h1>
    <a className="text-link" href="/admin/onboarding-settings">Գրանցման կարգավորումներ →</a>
    <a className="text-link" href={includeTest?"/admin":"/admin?test=1"}>{includeTest?"Թաքցնել փորձնական տվյալները":"Ցուցադրել փորձնական տվյալները"}</a>
    <dl className="admin-metrics">{[
      ["Ամսական պարբերական եկամուտ",amd(metrics.mrr)],
      ["Ակտիվ հաճախորդներ",metrics.active],
      ["Նոր՝ այս ամիս",metrics.new],
      ["Հեռացած՝ այս ամիս",metrics.churned],
    ].map(([label,value])=><div key={label} className="card"><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <section className="card"><h2>Փաթեթների բաշխում</h2>
      {metrics.plans.length?<ul className="admin-items">{metrics.plans.map(plan=><li key={plan.name}>
        <div className="admin-usage"><label>{plan.name}<meter min={0} max={planCount} value={plan.count} /></label><strong>{plan.count}</strong></div>
      </li>)}</ul>:<p>Ակտիվ բաժանորդագրություններ չկան։</p>}
    </section>
    <section className="admin-versions">
      <h2>Չվճարված հաշիվներ</h2>
      <InvoiceCards invoices={invoices}/>
      <a className="text-link" href="/admin/billing">Բոլոր վճարումները →</a>
    </section>
  </>;
}
