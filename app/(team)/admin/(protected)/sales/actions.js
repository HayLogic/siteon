"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "../../../../../lib/admin";
import { emailValid,phoneValid,requiredError } from "../../../../../lib/forms/fields";
import { uuid } from "../../../../../lib/admin-format";

export async function newLead(form) {
  const { db } = await requireAdmin();
  const lead_name = String(form.get("name") ?? "").trim();
  const lead_phone = String(form.get("phone") ?? "").trim();
  const lead_email = String(form.get("email") ?? "").trim();
  const errors={};
  if (!lead_name || lead_name.length>120) errors.name=lead_name?"Օգտագործեք մինչև 120 նիշ։":requiredError;
  if (!phoneValid(lead_phone)) errors.phone="Մուտքագրեք վավեր հեռախոսահամար։";
  if (lead_email && !emailValid(lead_email)) errors.email="Մուտքագրեք վավեր էլ․ հասցե։";
  if (Object.keys(errors).length) return {errors};
  const {error}=await db.rpc("add_sales_lead",{lead_name,lead_phone,lead_email});
  if (error) return {message:"Չհաջողվեց ավելացնել հայտը։"};
  redirect("/admin/sales?result=saved");
}

export async function moveLead(lead,destination) {
  const {db} = await requireAdmin();
  if (!uuid.test(lead) || !uuid.test(destination)) return false;
  const {error} = await db.rpc("move_sales_lead",{lead,destination});
  if (error) return false;
  revalidatePath("/admin/sales");
  return true;
}
