"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "../../../../../lib/admin";
import { uuid } from "../../../../../lib/admin-format";

export async function addBuildTask(form) {
  const { db } = await requireAdmin();
  const client = String(form.get("client") ?? "");
  const manager = String(form.get("manager") ?? "");
  const summary = String(form.get("summary") ?? "").trim();
  const localDue = String(form.get("due") ?? "");
  const due = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(localDue) ? new Date(`${localDue}:00+04:00`) : null;
  const errors={};
  if (!uuid.test(client)) errors.client="Ընտրեք հաճախորդին։";
  if (manager && !uuid.test(manager)) errors.manager="Ընտրեք վավեր մենեջեր։";
  if (!summary || summary.length>500) errors.summary="Մուտքագրեք առաջադրանքը՝ մինչև 500 նիշ։";
  if (!due || !Number.isFinite(due.getTime())) errors.due="Մուտքագրեք վավեր ամսաթիվ և ժամ։";
  if (Object.keys(errors).length) return {errors};
  const {error}=await db.rpc("add_build_task", { client, summary, manager: manager || null, due:due.toISOString() });
  if (error) return {message:"Չհաջողվեց ստեղծել առաջադրանքը։"};
  redirect("/admin/tasks?result=saved");
}

export async function updateWorkItem(id,type,manager,form) {
  const { db } = await requireAdmin();
  const status = String(form.get("status") ?? "");
  const result = uuid.test(id) && await db.rpc("update_work_item",{item:id,item_type:type,new_status:status});
  if (!result || result.error) return {errors:{status:"Այս կարգավիճակը հասանելի չէ առաջադրանքի համար։"}};
  const params = new URLSearchParams({result:"saved"});
  if (uuid.test(manager)) params.set("manager",manager);
  redirect(`/admin/tasks?${params}`);
}
