import { amd,date,paymentStatuses } from "../../../../../lib/admin-format";
import { payInvoice } from "./actions";

const methods = { bank_transfer:"Բանկային փոխանցում", idram:"Idram", telcell:"Telcell" };

export function InvoiceCards({invoices,editable=false}) {
  if (!invoices.length) return <p>Հաշիվներ չկան։</p>;
  return <div className="admin-grid">{invoices.map(invoice=><article className="card" key={invoice.id}>
    <h3><a href={`/admin/clients/${invoice.workspace_id}`}>{invoice.workspaces.name}</a></h3>
    <p><strong>{amd(invoice.amount)}</strong> · {paymentStatuses[invoice.status]}</p>
    <p>Վճարման ամսաթիվ՝ {date(invoice.due_at)}</p>
    {invoice.status==="paid" && <p>{methods[invoice.provider]} · {invoice.provider_ref} · {date(invoice.paid_at,true)}</p>}
    {editable && invoice.status==="pending" && <form className="admin-form" action={payInvoice.bind(null,invoice.id)}>
      <label>Վճարման եղանակ<select name="method" required>{Object.entries(methods).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <label>Գործարքի համար<input name="reference" maxLength={160} required/></label>
      <button className="button primary">Նշել որպես վճարված</button>
    </form>}
  </article>)}</div>;
}
