"use server";

import { redirect } from "next/navigation";
import { cabinetUrl,cabinetWorkspace } from "../../../../lib/cabinet";
import { uuid } from "../../../../lib/admin-format";

export async function schedulePlan(workspace,subscription,form) {
  const {db,role}=await cabinetWorkspace(workspace);
  const plan=String(form.get("plan")??"");
  const result=role==="owner" && uuid.test(subscription) && uuid.test(plan) &&
    await db.rpc("cabinet_schedule_plan",{subscription,plan});
  redirect(cabinetUrl("/billing",workspace)+"&status="+(result&&!result.error?"saved":"error"));
}
