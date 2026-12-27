import SiteOnLogo from "../../../../siteon-logo";
import { InvoiceLines } from "../../../../invoice-lines";
import { FormLegend,FieldMark } from "../../../../../lib/forms/labels";
import { ActionForm } from "../../../../../lib/forms/feedback";
import { amd,date,paymentStatuses } from "../../../../../lib/admin-format";
import { manualPaymentMethods as methods } from "../../../../../lib/payment-methods";
import { payInvoice,reviewInvoice } from "./actions";


export function InvoiceCards({invoices,editable=false}) {
  if (!invoices.length) return <p>Հաշիվներ չկան։</p>;
  return <div className="admin-grid">{invoices.map(invoice=>{
    const review=invoice.payment_reviews?.find(item=>item.status==="awaiting");
    return <article className="card" key={invoice.id}>
    <SiteOnLogo compact/>
    <h3><a href={`/admin/clients/${invoice.workspace_id}`}>{invoice.workspaces.name}</a></h3>
    <p><strong>{amd(invoice.amount)}</strong> · {paymentStatuses[invoice.status]}</p>
    <p>Վճարման ամսաթիվ՝ {date(invoice.due_at)}</p>
    <InvoiceLines invoice={invoice}/>
    <p>Հաշվի կոդը՝ <strong>{invoice.reference_code}</strong></p>
    {invoice.status==="paid" && <p>{methods[invoice.provider]} · {invoice.provider_ref} · {date(invoice.paid_at,true)}</p>}
    {editable && invoice.status==="pending" && (review?<ReviewForm invoice={invoice} review={review}/>:<ActionForm className="admin-form" action={payInvoice.bind(null,invoice.id)}><FormLegend/>
      <label><span className="field-caption">Վճարման եղանակ<FieldMark required/></span><select name="method" required>{Object.entries(methods).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <label><span className="field-caption">Գործարքի համար<FieldMark required/></span><input name="reference" maxLength={160} required/></label>
      <button className="button primary">Նշել որպես վճարված</button>
    </ActionForm>)}
  </article>})}</div>;
}

function ReviewForm({invoice,review}) {
  return <>
    <p><strong>Սպասում է հաստատման</strong></p>
    {review.receipt_path && <p><a className="text-link" href={`/admin/billing/receipt/${review.id}`} target="_blank" rel="noopener noreferrer">Բացել անդորրագիրը ↗</a></p>}
    <ActionForm className="admin-form" action={reviewInvoice.bind(null,review.id)}><FormLegend/>
      <label><span className="field-caption">Վճարման եղանակ<FieldMark required/></span><select required name="method">{Object.entries(methods).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <label><span className="field-caption">Գործարքի համար<FieldMark required/></span><input name="reference" maxLength={160} defaultValue={invoice.reference_code} required/></label>
      <label><span className="field-caption">Նշում<FieldMark/></span><textarea name="note" maxLength={500}/></label>
      <button className="button primary" name="decision" value="confirm">Հաստատել վճարումը</button>
    </ActionForm>
    <ActionForm className="admin-form" action={reviewInvoice.bind(null,review.id)}><FormLegend/>
      <label><span className="field-caption">Մերժման պատճառը<FieldMark required/></span><textarea name="note" maxLength={500} required/></label>
      <button className="button secondary" name="decision" value="reject">Մերժել</button>
    </ActionForm>
  </>;
}
