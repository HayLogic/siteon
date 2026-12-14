"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "../../../../../lib/admin";
import { uuid } from "../../../../../lib/admin-format";

export async function newLead(form) {
  const { db } = await requireAdmin();
  const lead_name = String(form.get("name") ?? "").trim();
  const lead_phone = String(form.get("phone") ?? "").trim();
  const lead_email = String(form.get("email") ?? "").trim();
  const valid = lead_name && lead_name.length<=120 && lead_phone.length<=30 && lead_email.length<=254;
  const result = valid && await db.rpc("add_sales_lead",{lead_name,lead_phone,lead_email});
  redirect(`/admin/sales?result=${result && !result.error ? "saved" : "error"}`);
}

export async function moveLead(lead,destination) {
  const {db} = await requireAdmin();
  if (!uuid.test(lead) || !uuid.test(destination)) return false;
  const {error} = await db.rpc("move_sales_lead",{lead,destination});
  if (error) return false;
  revalidatePath("/admin/sales");
  return true;
}
