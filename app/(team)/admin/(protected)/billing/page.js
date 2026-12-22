import { FormLegend,FieldMark } from "../../../../../lib/forms/labels";
import { requireAdmin } from "../../../../../lib/admin";
import { paymentStatuses,records } from "../../../../../lib/admin-format";
import { InvoiceCards } from "./invoices";

const statuses={...paymentStatuses,awaiting:"Սպասում է հաստատման"};

export default async function Billing({ searchParams }) {
  const {db} = await requireAdmin();
  const {result,status:requested} = await searchParams;
  const status = Object.hasOwn(statuses,requested) ? requested : "pending";
  const reviews=status==="awaiting"?"payment_reviews!inner(id,status,receipt_path)":"payment_reviews(id,status,receipt_path)";
  let query=db.from("payments").select(`*,workspaces!inner(name,is_internal),${reviews}`)
    .eq("workspaces.is_internal",false).eq("status",status==="awaiting"?"pending":status)
    .order("due_at",{ascending:status==="pending" || status==="awaiting"}).limit(100);
  if (status==="awaiting") query=query.eq("payment_reviews.status","awaiting");
  const invoices=records(await query);
  return <>
    <h1>Վճարումներ</h1>
    {result==="saved" && <p role="status">Վճարումը գրանցված է։</p>}
    {result==="rejected" && <p role="status">Վճարումը մերժվել է։ Հաճախորդը կստանա պատճառը։</p>}
    {result==="review-error" && <p role="alert">Չհաջողվեց ավարտել ստուգումը։ Ստուգեք տվյալներն ու հաշվի կարգավիճակը։</p>}
    {result==="error" && <p role="alert">Չհաջողվեց գրանցել վճարումը։ Ստուգեք գործարքի համարը։</p>}
    <form className="admin-filters" action="/admin/billing"><FormLegend/>
      <label><span className="field-caption">Կարգավիճակ<FieldMark/></span><select name="status" defaultValue={status}>{Object.entries(statuses).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <button className="button secondary">Զտել</button>
    </form>
    <InvoiceCards invoices={invoices} editable/>
  </>;
}
