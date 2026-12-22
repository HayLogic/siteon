import { FormLegend,FieldMark } from "../../../../../lib/forms/labels";
import { requireAdmin } from "../../../../../lib/admin";
import { clientStatuses, records, uuid } from "../../../../../lib/admin-format";

const perPage = 30;

export default async function Clients({ searchParams }) {
  const { db } = await requireAdmin();
  const filters = await searchParams;
  const q = typeof filters.q === "string" ? filters.q.trim().slice(0,100) : "";
  const status = Object.hasOwn(clientStatuses, filters.status) ? filters.status : "";
  const plan = uuid.test(filters.plan) ? filters.plan : "";
  const manager = uuid.test(filters.manager) ? filters.manager : "";
  const page = Math.min(10000, Math.max(1, Number.parseInt(filters.page, 10) || 1));
  const first = (page-1) * perPage;

  let query = db.from("workspaces").select(`
    id,name,industry,status,is_test,manager:users!workspaces_manager_id_fkey(name),
    subscriptions(id,status,plans!subscriptions_plan_id_fkey(name))
    ${plan ? ",match:subscriptions!inner(plan_id)" : ""}
  `, { count: "exact" }).eq("is_internal",false).order("name").order("id").range(first,first+perPage-1);
  if (q) query = query.ilike("name", `%${q.replace(/[\\%_]/g, "\\$&")}%`);
  if (status) query = query.eq("status",status);
  if (plan) query = query.eq("match.plan_id",plan).neq("match.status","ended");
  if (manager) query = query.eq("manager_id",manager);

  const [result, planResult, teamResult] = await Promise.all([
    query, db.from("plans").select("id,name").order("price_amd"),
    db.from("users").select("id,name").in("role",["superadmin","manager"]).order("name"),
  ]);
  const clients = records(result);
  const plans = records(planResult);
  const team = records(teamResult);

  function pageLink(target) {
    return `/admin/clients?${new URLSearchParams({ q,status,plan,manager,page:String(target) })}`;
  }

  return <>
    <h1>Հաճախորդներ</h1>
    <form className="admin-filters" action="/admin/clients"><FormLegend/>
      <label><span className="field-caption">Բիզնեսի անուն<FieldMark/></span><input name="q" type="search" defaultValue={q} maxLength={100} /></label>
      <label><span className="field-caption">Կարգավիճակ<FieldMark/></span><select name="status" defaultValue={status}><option value="">Բոլորը</option>{Object.entries(clientStatuses).map(([key,name]) => <option key={key} value={key}>{name}</option>)}</select></label>
      <label><span className="field-caption">Փաթեթ<FieldMark/></span><select name="plan" defaultValue={plan}><option value="">Բոլորը</option>{plans.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <label><span className="field-caption">Մենեջեր<FieldMark/></span><select name="manager" defaultValue={manager}><option value="">Բոլորը</option>{team.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
      <button className="button primary">Զտել</button>
    </form>
    {!clients.length ? <p>Հաճախորդներ չեն գտնվել։</p> :
      <table className="admin-table admin-client-list"><thead><tr>{["Բիզնես","Կարգավիճակ","Փաթեթ","Մենեջեր"].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{clients.map(client => <tr key={client.id}>
          <th scope="row"><a href={`/admin/clients/${client.id}`}>{client.name}</a></th>
          <td data-label="Կարգավիճակ"><span className={`admin-state state-${client.status}`}>{clientStatuses[client.status]}</span></td>
          <td data-label="Փաթեթ">{[...new Set(client.subscriptions.filter(s=>s.status!=="ended").map(s=>s.plans?.name).filter(Boolean))].join(", ") || "—"}</td>
          <td data-label="Մենեջեր">{client.manager?.name || "—"}</td>
        </tr>)}</tbody>
      </table>}
    <nav className="admin-pagination" aria-label="Հաճախորդների էջեր">
      {page > 1 && <a className="button secondary" href={pageLink(page-1)}>Նախորդ</a>}
      {result.count > first + perPage && <a className="button secondary" href={pageLink(page+1)}>Հաջորդ</a>}
    </nav>
  </>;
}
