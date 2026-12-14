"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "../../../../../lib/admin";
import { uuid } from "../../../../../lib/admin-format";

export async function payInvoice(invoice,form) {
  const { db } = await requireAdmin();
  const method = String(form.get("method") ?? "");
  const reference = String(form.get("reference") ?? "").trim();
  const valid = uuid.test(invoice) && ["bank_transfer","idram","telcell"].includes(method) && reference && reference.length<=160;
  const result = valid && await db.rpc("mark_invoice_paid",{invoice,method,reference});
  revalidatePath("/admin");
  redirect(`/admin/billing?result=${result && !result.error ? "saved" : "error"}`);
}
