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
  const valid = uuid.test(invoice) && validTransfer(method,reference);
  const result = valid && await db.rpc("mark_invoice_paid",{invoice,method,reference});
  if (result && !result.error) after(()=>dispatchNotifications());
  revalidatePath("/admin");
  redirect(`/admin/billing?result=${result && !result.error ? "saved" : "error"}`);
}

export async function reviewInvoice(review,form) {
  const {db}=await requireAdmin();
  const approved=form.get("decision")==="confirm";
  const note=String(form.get("note")??"").trim();
  const method=String(form.get("method")??"");
  const transfer_ref=String(form.get("reference")??"").trim();
  const valid=uuid.test(review) && note.length<=500 &&
    (approved?validTransfer(method,transfer_ref):form.get("decision")==="reject" && note);
  const result=valid && await db.rpc("decide_payment_review",{review,approved,note,method,transfer_ref});
  if (result && !result.error) after(()=>dispatchNotifications());
  revalidatePath("/admin");
  revalidatePath("/admin/tasks");
  redirect("/admin/billing?status=awaiting&result="+(result && !result.error?(approved?"saved":"rejected"):"review-error"));
}

function validTransfer(method,reference) {
  return Object.hasOwn(manualPaymentMethods,method) && reference.length>0 && reference.length<=160;
}
