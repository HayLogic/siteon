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
  const valid = uuid.test(client) && (!manager || uuid.test(manager)) && summary && summary.length <= 500
    && due && Number.isFinite(due.getTime());
  const result = valid && await db.rpc("add_build_task", { client, summary, manager: manager || null, due:due.toISOString() });
  redirect(`/admin/tasks?result=${result && !result.error ? "saved" : "error"}`);
}

export async function updateWorkItem(id,type,manager,form) {
  const { db } = await requireAdmin();
  const status = String(form.get("status") ?? "");
  const result = uuid.test(id) && await db.rpc("update_work_item",{item:id,item_type:type,new_status:status});
  const params = new URLSearchParams({result:result && !result.error ? "saved" : "error"});
  if (uuid.test(manager)) params.set("manager",manager);
  redirect(`/admin/tasks?${params}`);
}
