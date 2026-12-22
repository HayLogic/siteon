"use server";

import { after } from "next/server";
import { dispatchNotifications } from "../../../../../lib/notifications/server";
import { manualPaymentMethods } from "../../../../../lib/payment-methods";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "../../../../../lib/admin";
import { uuid } from "../../../../../lib/admin-format";

export async function payInvoice(invoice,form) {
  const { db } = await requireAdmin();
  const method = String(form.get("method") ?? "");
  const reference = String(form.get("reference") ?? "").trim();
  const errors=transferErrors(method,reference);
  if (Object.keys(errors).length) return {errors};
  const valid=uuid.test(invoice);
  const result = valid && await db.rpc("mark_invoice_paid",{invoice,method,reference});
  if (result && !result.error) after(()=>dispatchNotifications());
  revalidatePath("/admin");
  if (!result || result.error) return {message:"Չհաջողվեց գրանցել վճարումը։"};
  redirect("/admin/billing?result=saved");
}

export async function reviewInvoice(review,form) {
  const {db}=await requireAdmin();
  const approved=form.get("decision")==="confirm";
  const note=String(form.get("note")??"").trim();
  const method=String(form.get("method")??"");
  const transfer_ref=String(form.get("reference")??"").trim();
  const errors=approved?transferErrors(method,transfer_ref):{};
  if (note.length>500 || (!approved && !note)) errors.note="Մուտքագրեք պատճառը՝ մինչև 500 նիշ։";
  if (Object.keys(errors).length) return {errors};
  const valid=uuid.test(review) && (approved || form.get("decision")==="reject");
  const result=valid && await db.rpc("decide_payment_review",{review,approved,note,method,transfer_ref});
  if (result && !result.error) after(()=>dispatchNotifications());
  revalidatePath("/admin");
  revalidatePath("/admin/tasks");
  if (!result || result.error) return {message:"Չհաջողվեց ավարտել ստուգումը։"};
  redirect("/admin/billing?status=awaiting&result="+(approved?"saved":"rejected"));
}

function transferErrors(method,reference) {
  const errors={};
  if (!Object.hasOwn(manualPaymentMethods,method)) errors.method="Ընտրեք վճարման եղանակը։";
  if (!reference || reference.length>160) errors.reference="Մուտքագրեք գործարքի համարը՝ մինչև 160 նիշ։";
  return errors;
}
