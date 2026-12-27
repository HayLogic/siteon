import { InvoiceLines,NextInvoiceLines } from "../../../../../invoice-lines";
import Invitations from "./invitations";
import { onboardingStages } from "../../../../../../lib/onboarding";
import { industryLabel,readIndustryCatalog,suggestedTemplate } from "../../../../../../lib/industry-catalog";
import { FormLegend,FieldMark } from "../../../../../../lib/forms/labels";
import { ActionForm } from "../../../../../../lib/forms/feedback";
import { notFound } from "next/navigation";
import { requireAdmin } from "../../../../../../lib/admin";
import BillingSchedule from "../../../../../billing-schedule";
import { amd, auditEntities, clientStatuses, date, paymentStatuses, records, requestStatuses, siteStatuses, uuid } from "../../../../../../lib/admin-format";
import { startSupport } from "../../../support/actions";
import HandoverForm from "./handover-form";
import CreateSiteForm from "./create-site-form";
import { saveClient } from "../actions";

export default async function Client({ params, searchParams }) {
  const { db,role } = await requireAdmin();
  const { id } = await params;
  const { result } = await searchParams;
  if (!uuid.test(id)) notFound();
  const client = records(await db.from("workspaces").select("*").eq("id",id).eq("is_internal",false).maybeSingle());
  if (!client) notFound();

  const [team, sites, subscriptions, plans, payments, changes, notes, audit, members] = (await Promise.all([
    db.from("users").select("id,name").in("role",["manager","superadmin"]).order("name"),
    db.from("sites").select("id,name,status,subdomain,custom_domain,retain_until").eq("workspace_id",id).order("name"),
    db.from("subscriptions").select("*,plan:plans!subscriptions_plan_id_fkey(name),pending:plans!subscriptions_pending_plan_id_fkey(name)").eq("workspace_id",id).order("created_at",{ascending:false}),
    db.from("plans").select("id,name,code").order("price_amd"),
    db.from("payments").select("id,due_at,amount,status,line_items,reference_code,provider_ref,paid_at,invoice_url").eq("workspace_id",id).order("due_at",{ascending:false}).limit(50),
    db.from("change_requests").select("id,text,status,sla_due_at").eq("workspace_id",id).order("created_at",{ascending:false}).limit(50),
    db.from("notes").select("id,text,created_at,author:users(name)").eq("workspace_id",id).is("lead_id",null).order("created_at",{ascending:false}).limit(50),
    db.from("audit_log").select("*").eq("workspace_id",id).order("at",{ascending:false}).order("id",{ascending:false}).limit(50),
    role==="superadmin" ? db.from("workspace_members").select("user_id,users!inner(name,role)")
      .eq("workspace_id",id).in("users.role",["owner","staff"]) : Promise.resolve({data:[]}),
  ])).map(records);

  const catalog=await readIndustryCatalog();
  const invitations=records(await db.rpc("team_invitations",{client:id}));
  const [onboarding,details,canStartBilling]=(await Promise.all([
    db.rpc("onboarding_progress",{client:id}),
    db.rpc("team_client_details",{client:id}),
    db.rpc("team_can_start_billing",{client:id}),
  ])).map(records);
  return <>
    <a className="text-link" href="/admin/clients">← Հաճախորդներ</a>
    <h1>{client.name}</h1>
    {onboarding && <section className="card"><h2>Գրանցման ընթացքը</h2>
      <ol>{onboardingStages.map((label,index)=><li key={label} aria-current={index===onboarding.stage?"step":undefined}>
        {index===onboarding.stage?<strong>{label}</strong>:label}
      </li>)}</ol>
      {onboarding.site && <a href={"/admin/sites/"+onboarding.site}>Բացել կայքի սևագիրը</a>}
    </section>}
    {result === "saved" && <p role="status">Փոփոխությունը պահպանված է։</p>}
    {result === "duplicate" && <p role="alert">Այս ենթադոմենն արդեն օգտագործվում է։</p>}
    {result === "error" && <p role="alert">Չհաջողվեց պահպանել փոփոխությունը։</p>}
    <Invitations client={id} items={invitations}/>
    <div className="admin-grid">
      <section className="card"><h2>Բիզնեսի տվյալներ</h2>
        <dl className="admin-data">{[["Ոլորտ",industryLabel(catalog,client.industry)],["Հեռախոս",client.phone],["Հասցե",client.address],["Instagram",client.instagram],["Աղբյուր",client.utm_source],
          ["Կոնտակտային անձ",details?.contact],
          ["Հաշվի էլ․ հասցե",details?.email && <a href={`mailto:${encodeURIComponent(details.email).replace("%40","@")}`}>{details.email}</a>],
          ["Գրանցման ամսաթիվ",date(details?.registered_at)],
          ["Գրանցման համարը",details?.reference]].map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value || "—"}</dd></div>)}</dl>
        <ActionForm className="admin-form" action={saveClient.bind(null,id,"profile")}><FormLegend/>
          <label><span className="field-caption">Կարգավիճակ<FieldMark required/></span><select required name="status" defaultValue={client.status}>{Object.entries(clientStatuses).map(([key,name]) => <option key={key} value={key}>{name}</option>)}</select></label>
          <label><span className="field-caption">Մենեջեր<FieldMark/></span><select name="manager" defaultValue={client.manager_id ?? ""}><option value="">Չնշանակված</option>{team.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
          <button className="button primary">Պահպանել</button>
        </ActionForm>
      </section>
      {role==="superadmin" && members.length>0 && <section className="card"><h2>Աջակցություն</h2>
        <ActionForm className="admin-form" action={startSupport.bind(null,id)}><FormLegend/>
          <label><span className="field-caption">Հաճախորդի հաշիվը<FieldMark required/></span><select name="member" required>{members.map(m=><option key={m.user_id} value={m.user_id}>{m.users.name}</option>)}</select></label>
          <button className="button secondary">Մուտք որպես հաճախորդ</button>
        </ActionForm>
      </section>}
      <section className="card"><h2>Կայքեր</h2>{sites.length ? <ul className="admin-items">{sites.map(site => <li key={site.id}><a href={`/admin/sites/${site.id}`}>{site.name}</a><p>{site.custom_domain || `${site.subdomain}.siteon.am`} · {siteStatuses[site.status]}</p>{site.retain_until && <p>Տվյալների պահպանման ժամկետը՝ {date(site.retain_until)}</p>}</li>)}</ul> : <p>Կայքեր չկան։</p>}
        <CreateSiteForm client={id} name={client.name} templates={catalog.templates}
          template={suggestedTemplate(catalog,client.industry)} hasSite={sites.some(site=>site.status!=="archived")}/>
      </section>
      <section className="card"><h2>Բաժանորդագրություններ</h2>
        {canStartBilling && <HandoverForm client={id}/>}
        {subscriptions.length ? <ul className="admin-items">{subscriptions.map(sub => <li key={sub.id}>
        <strong>{sub.plan.name} · {amd(sub.price_amd)}</strong>
        <p>Պայմանագիր՝ {date(sub.contract_start)} – {date(sub.contract_end)}</p>
        <BillingSchedule subscription={sub}/>
        <NextInvoiceLines db={db} subscription={sub}/>
        {sub.pending && <p>Նախատեսված փաթեթ՝ {sub.pending.name} · {date(sub.pending_plan_at)}</p>}
        {sub.next_charge_at && ["active","unpaid","suspended"].includes(sub.status) &&
          <ActionForm className="admin-form" action={saveClient.bind(null,id,"plan")}><FormLegend/>
            <input type="hidden" name="subscription" value={sub.id} />
            <label><span className="field-caption">Հաջորդ գանձման փաթեթը<FieldMark required/></span><select required name="plan" defaultValue={sub.pending_plan_id || sub.plan_id}>{plans.filter(p=>p.code!=="crm_only" || !sub.site_id).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            <button className="button secondary">Պահպանել փաթեթը</button>
          </ActionForm>}
      </li>)}</ul> : <p>Բաժանորդագրություններ չկան։</p>}</section>
      <section className="card"><h2>Վճարումներ</h2>{payments.length ? <ul className="admin-items">{payments.map(p=><li key={p.id}><strong>{amd(p.amount)} · {paymentStatuses[p.status]}</strong><InvoiceLines invoice={p}/><p>{p.reference_code} · {date(p.due_at)}{p.paid_at && ` · ${date(p.paid_at)}`}{p.provider_ref && ` · ${p.provider_ref}`}</p></li>)}</ul> : <p>Վճարումներ չկան։</p>}</section>
      <section className="card"><h2>Փոփոխության հարցումներ</h2>{changes.length ? <ul className="admin-items">{changes.map(item=><li key={item.id}><strong>{item.text}</strong><p>{requestStatuses[item.status]} · {date(item.sla_due_at,true)}</p></li>)}</ul> : <p>Հարցումներ չկան։</p>}</section>
      <section className="card"><h2>Նշումներ</h2>
        {notes.length > 0 && <ul className="admin-items">{notes.map(note=><li key={note.id}><p>{note.text}</p><small>{note.author?.name || "—"} · {date(note.created_at,true)}</small></li>)}</ul>}
        <ActionForm className="admin-form" action={saveClient.bind(null,id,"note")}><FormLegend/><label><span className="field-caption">Նոր նշում<FieldMark required/></span><textarea name="text" required maxLength={2000} rows={3}/></label><button className="button secondary">Ավելացնել նշում</button></ActionForm>
      </section>
      <section className="card"><h2>Գործողությունների պատմություն</h2>{audit.length ? <ul className="admin-items">{audit.map(entry=><li key={entry.id}>
        <details><summary>{({insert:"Ավելացում",update:"Փոփոխություն",delete:"Ջնջում",cancel:"Չեղարկում",confirm_handover:"Հանձնումը հաստատվել է",support_started:"Հաճախորդի դիտման սկիզբ",support_ended:"Հաճախորդի դիտման ավարտ"})[entry.action] || entry.action} · {date(entry.at,true)}</summary>
          <p>{team.find(u=>u.id===entry.actor_id)?.name || entry.actor_id || "Համակարգ"} · {auditEntities[entry.entity] || entry.entity}</p>
          {entry.before && <><strong>Մինչև</strong><pre>{JSON.stringify(entry.before,null,2)}</pre></>}{entry.after && <><strong>Հետո</strong><pre>{JSON.stringify(entry.after,null,2)}</pre></>}
        </details>
      </li>)}</ul> : <p>Գործողություններ չկան։</p>}</section>
    </div>
  </>;
}
