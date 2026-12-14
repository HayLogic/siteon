import { requireAdmin } from "../../../../../lib/admin";
import { paymentStatuses,records } from "../../../../../lib/admin-format";
import { InvoiceCards } from "./invoices";

export default async function Billing({ searchParams }) {
  const {db} = await requireAdmin();
  const {result,status:requested} = await searchParams;
  const status = Object.hasOwn(paymentStatuses,requested) ? requested : "pending";
  const invoices = records(await db.from("payments").select("*,workspaces!inner(name,is_internal)")
    .eq("workspaces.is_internal",false).eq("status",status).order("due_at",{ascending:status==="pending"}).limit(100));
  return <>
    <h1>Վճարումներ</h1>
    {result==="saved" && <p role="status">Վճարումը գրանցված է։</p>}
    {result==="error" && <p role="alert">Չհաջողվեց գրանցել վճարումը։ Ստուգեք գործարքի համարը։</p>}
    <form className="admin-filters" action="/admin/billing">
      <label>Կարգավիճակ<select name="status" defaultValue={status}>{Object.entries(paymentStatuses).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <button className="button secondary">Զտել</button>
    </form>
    <InvoiceCards invoices={invoices} editable/>
  </>;
}
