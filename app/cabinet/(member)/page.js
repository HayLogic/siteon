import { ActionForm } from "../../../lib/forms/feedback";
import { submitDetails } from "./onboarding-actions";
import { connectTelegram } from "../notifications";
import { notFound } from "next/navigation";
import { cabinetUrl, cabinetWorkspace } from "../../../lib/cabinet";
import { date, records } from "../../../lib/admin-format";
import { canonicalOrigin } from "../../../lib/tenant/seo";

export default async function Home({searchParams}) {
  const query=await searchParams;
  const {db,workspace,memberships,role}=await cabinetWorkspace(query.workspace);
  if (!workspace) return <section className="card"><h1>Ձեր կաբինետը</h1><p>Այս հաշվին աշխատանքային տարածք դեռ կցված չէ։</p></section>;
  const [sites,subscriptions]=(await Promise.all([
    db.from("sites").select("id,name,subdomain,custom_domain,status").eq("workspace_id",workspace.id).neq("status","archived").order("name"),
    db.from("subscriptions").select("id,site_id,status,next_charge_at,plan:plans!subscriptions_plan_id_fkey(name)")
      .eq("workspace_id",workspace.id).neq("status","ended").order("created_at",{ascending:false}),
  ])).map(records);
  const site=query.site?sites.find(s=>s.id===query.site):sites[0];
  if (query.site && !site) notFound();
  const subscription=subscriptions.find(s=>s.site_id===(site?.id??null)) || subscriptions.find(s=>s.site_id==null);
  const totals=records(await db.rpc("cabinet_month",{workspace:workspace.id,site:site?.id??null}));
  const onboarding=role==="owner"?records(await db.rpc("onboarding_progress",{client:workspace.id})):null;
  return <>
    <h1>{workspace.name}</h1>
    {memberships.length>1 && <nav aria-label="Աշխատանքային տարածքներ" className="cabinet-links">
      {memberships.map(({workspace:w})=><a className="button secondary" aria-current={w.id===workspace.id?"page":undefined}
        key={w.id} href={cabinetUrl("",w.id)}>{w.name}</a>)}
    </nav>}
    {sites.length>1 && <nav aria-label="Կայքեր" className="cabinet-links">
      {sites.map(s=><a className="button secondary" aria-current={s.id===site?.id?"page":undefined}
        key={s.id} href={cabinetUrl("",workspace.id,s.id)}>{s.name}</a>)}
    </nav>}
    {role==="owner" && process.env.TELEGRAM_BOT_USERNAME && <form action={connectTelegram.bind(null,workspace.id)}><button className="button secondary">Միացնել Telegram ծանուցումները</button></form>}
    {onboarding?.site && !onboarding.published && onboarding.stage<4 && <section className="card cabinet-card">
      <h2>Ձեր կայքի պատրաստումը</h2>
      <ol>
        <li><a href={cabinetUrl("/editor",workspace.id,onboarding.site)}>Լրացրեք բիզնեսի տվյալները (ձևերով կամ Excel-ով)</a></li>
        <li><a href={cabinetUrl("/editor",workspace.id,onboarding.site)}>Վերբեռնեք լոգոն և նկարները</a></li>
      </ol>
      {onboarding.stage<2 && <ActionForm action={submitDetails.bind(null,workspace.id)}><button className="button primary">Ուղարկել ստուգման</button></ActionForm>}
      {onboarding.stage===2 && <p>Տվյալները պատրաստ են։ Մենեջերն աշխատում է կայքի վրա։</p>}
      {onboarding.stage===3 && <a className="button primary" href={cabinetUrl("/preview",workspace.id)}>Բացել նախադիտումը</a>}
    </section>}
    {onboarding?.published && onboarding.stage===3 && <p>Կայքը պատրաստ է։</p>}
    <h2>Այս ամիս</h2>
    <dl className="cabinet-metrics">{[["Այցեր",totals.visits],["Հայտեր",totals.leads],["Զանգի սեղմումներ",totals.calls],["WhatsApp-ի սեղմումներ",totals.whatsapp]].map(([label,value])=>
      <div className="card" key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <section className="card cabinet-card">
      <h2>{site?.name || "Ձեր կայքը"}</h2>
      {site?.status==="live" && <a className="text-link" href={canonicalOrigin({subdomain:site.subdomain,customDomain:site.custom_domain})}>Բացել կայքը →</a>}
      <p>Փաթեթ՝ {subscription?.plan?.name || "—"}</p>
      <p>Հաջորդ վճարումը՝ {date(subscription?.next_charge_at)}</p>
      <a className="text-link" href={cabinetUrl("/billing",workspace.id)}>Վճարումներ և պայմանագիր →</a>
      <a className="text-link" href={cabinetUrl("/crm",workspace.id)}>Դիտել հայտերը →</a>
      <a className="text-link" href={cabinetUrl("/reports",workspace.id,site?.id)}>Հաշվետվություններ →</a>
      {site && role==="owner" && <a className="text-link" href={cabinetUrl("/editor",workspace.id,site.id)}>Խմբագրել կայքը →</a>}
    </section>
  </>;
}
