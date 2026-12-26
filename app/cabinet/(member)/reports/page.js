import { notFound } from "next/navigation";
import { cabinetUrl,cabinetWorkspace,requireCabinet } from "../../../../lib/cabinet";
import { records,uuid } from "../../../../lib/admin-format";
import { sourceLabels } from "../../../../lib/cabinet-crm";
import { reportMetrics,reportMonth } from "../../../../lib/monthly-reports";
import "./reports.css";

const reportFields="id,workspace_id,site_id,month,metrics,previous_metrics,sites(name)";

function Comparison({label,current=0,previous=0}) {
  const maximum=Math.max(current,previous,1);
  return <li>
    <strong>{label}</strong>
    <div className="report-bar"><span>Հաշվետու ամիս</span><meter min={0} max={maximum} value={current} aria-label={label+"՝ հաշվետու ամիս"}/><b>{current}</b></div>
    <div className="report-bar"><span>Նախորդ ամիս</span><meter min={0} max={maximum} value={previous} aria-label={label+"՝ նախորդ ամիս"}/><b>{previous}</b></div>
  </li>;
}

function Report({report}) {
  const current=report.metrics;
  const previous=report.previous_metrics;
  const sources=[...new Set([...Object.keys(current.sources),...Object.keys(previous.sources)])].sort();
  return <article className="card report">
    <h2>{report.sites.name} · {reportMonth(report.month)}</h2>
    {!current.full_month && <p>Այս ամսվա համար ամբողջական տվյալներ չկան։ Ցուցադրված են միայն գրանցված թվերը։</p>}
    {!previous.full_month && <p>Նախորդ ամսվա համար ամբողջական տվյալներ չկան։</p>}
    <ul className="report-comparisons">{reportMetrics.map(([key,label])=>
      <Comparison key={key} label={label} current={current[key]} previous={previous[key]}/>)}</ul>
    <h3>Հայտերն ըստ աղբյուրի</h3>
    {sources.length ? <ul className="report-comparisons">{sources.map(key=>
      <Comparison key={key} label={sourceLabels[key] || key} current={current.sources[key]} previous={previous.sources[key]}/>)}</ul> :
      <p>Կայքին վերագրված հայտեր չեն գրանցվել։</p>}
    <h3>Ամենաշատ այցելված էջերը</h3>
    {current.top_pages.length?<ol className="report-pages">{current.top_pages.map(page=><li key={page.path}><span>{page.path}</span> <b>{page.visits}</b></li>)}</ol>:
      <p>Էջերի այցելությունների տվյալներ դեռ չկան։</p>}
  </article>;
}

export default async function Reports({searchParams}) {
  const q=await searchParams;
  const {db}=await requireCabinet();
  let linked;
  if (q.report!==undefined) {
    if (typeof q.report!=="string" || !uuid.test(q.report)) notFound();
    linked=records(await db.from("monthly_site_reports").select(reportFields).eq("id",q.report).maybeSingle());
    if (!linked) notFound();
  }
  const {workspace}=await cabinetWorkspace(linked?.workspace_id ?? q.workspace);
  if (!workspace) return <p>Այս հաշվին աշխատանքային տարածք դեռ կցված չէ։</p>;
  const site=linked?.site_id ?? q.site;
  if (site!==undefined && (typeof site!=="string" || !uuid.test(site))) notFound();
  const query=db.from("monthly_site_reports").select(reportFields)
    .eq("workspace_id",workspace.id).order("month",{ascending:false}).order("id").limit(100);
  if (site) query.eq("site_id",site);
  const [sites,list]=(await Promise.all([
    db.from("sites").select("id,name").eq("workspace_id",workspace.id).neq("status","archived").order("name"),
    query,
  ])).map(records);
  if (site && !sites.some(row=>row.id===site)) notFound();
  const active=linked ?? list[0];

  return <section className="cabinet-stack">
    <a className="text-link" href={cabinetUrl("",workspace.id,site)}>← Կաբինետ</a>
    <h1>Հաշվետվություններ</h1>
    {sites.length>1 && <nav className="cabinet-links" aria-label="Կայքեր">
      <a className="button secondary" href={cabinetUrl("/reports",workspace.id)} aria-current={!site?"page":undefined}>Բոլոր կայքերը</a>
      {sites.map(row=><a className="button secondary" key={row.id} href={cabinetUrl("/reports",workspace.id,row.id)}
        aria-current={site===row.id?"page":undefined}>{row.name}</a>)}
    </nav>}
    {list.length>0 && <nav className="cabinet-links" aria-label="Ամսական հաշվետվություններ">
      {list.map(row=><a className="button secondary" key={row.id} href={cabinetUrl("/reports",workspace.id)+"&report="+row.id}
        aria-current={active?.id===row.id?"page":undefined}>{reportMonth(row.month)}{!site && " · "+row.sites.name}</a>)}
    </nav>}
    {active ? <Report report={active}/> : <p>Ամսական հաշվետվություններ դեռ չկան։</p>}
  </section>;
}
