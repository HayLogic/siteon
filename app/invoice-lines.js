import { amd } from "../lib/admin-format";
import { invoiceLineText } from "../lib/language-invoice";

export function InvoiceLines({invoice}) {
  if (invoice?.line_items?.length<2 || !invoice?.line_items?.length) return null;
  return <div className="invoice-language-lines">
    <ul>{invoice.line_items.map(line=><li key={line.locale || line.kind}>{invoiceLineText(line)}</li>)}</ul>
    <strong>Ընդամենը՝ {amd(invoice.amount)}</strong>
  </div>;
}

export async function NextInvoiceLines({db,subscription}) {
  if (!subscription.next_charge_at) return null;
  const {data}=await db.rpc("next_subscription_invoice",{subscription:subscription.id});
  return data?.line_items?.length>1?<section aria-label="Հաջորդ հաշիվ"><p>Հաջորդ հաշիվը</p><InvoiceLines invoice={data}/></section>:null;
}
