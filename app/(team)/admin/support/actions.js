"use server";

import { redirect } from "next/navigation";
import { requireAdmin, teamSession } from "../../../../lib/admin";
import { uuid } from "../../../../lib/admin-format";

export async function startSupport(client,form) {
  const { db,role } = await requireAdmin();
  const member = String(form.get("member") ?? "");
  if (!uuid.test(client)) redirect("/admin/clients");
  const result = role==="superadmin" && uuid.test(member) && await db.rpc("start_support_session",{client,member});
  if (!result || result.error) return {errors:{member:"Այս հաշվով դիտումը հասանելի չէ։"}};
  redirect("/admin/support");
}

export async function endSupport(workspace) {
  const session = await teamSession();
  if (!session?.verified || session.role!=="superadmin") redirect("/admin/login");
  const {error} = await session.db.rpc("end_support_session");
  if (error) redirect("/admin/support?result=error");
  redirect(uuid.test(workspace)?`/admin/clients/${workspace}`:"/admin");
}
