"use server";

import { authEmail } from "../../../../lib/notifications/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cabinetUrl,cabinetWorkspace } from "../../../../lib/cabinet";
import { uuid } from "../../../../lib/admin-format";

export async function moveLead(workspace,lead,stage) {
  if (![workspace,lead,stage].every(id=>uuid.test(id))) return false;
  const {db}=await cabinetWorkspace(workspace);
  const {error}=await db.rpc("cabinet_lead_action",{workspace,lead,operation:"move",payload:{stage}});
  if (!error) revalidatePath("/cabinet/crm");
  return !error;
}

export async function crmAction(workspace,lead,operation,form) {
  const {db,role}=await cabinetWorkspace(workspace);
  const field=key=>String(form.get(key)??"").trim();
  let result;
  if (operation==="invite" && role==="owner") {
    const email=field("email").toLowerCase();
    result=await db.rpc("cabinet_invite_staff",{workspace,email});
    if (!result.error && result.data.invite && !await authEmail({
      to:email,type:result.data.existing?"magiclink":"invite",path:"/cabinet/accept",invite:result.data.invite,
    })) result={error:{code:"mail"}};
  } else if (operation==="merge") {
    result=await db.rpc("cabinet_merge_contacts",{workspace,phone:field("phone")});
  } else if (["add","note","tags","reminder","complete"].includes(operation)) {
    const due=field("due");
    const payload={name:field("name"),phone:field("phone"),email:field("email"),source:field("source"),
      text:field("text"),task:field("task"),due:/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(due)?due+":00+04:00":null};
    result=await db.rpc("cabinet_lead_action",{workspace,lead,operation,payload});
  }
  revalidatePath("/cabinet/crm");
  const target=cabinetUrl("/crm"+(lead&&uuid.test(lead)?"/"+lead:""),workspace);
  redirect(target+"&status="+(result&&!result.error?"saved":result?.error?.code==="PT429"?"limit":
    result?.error?.code==="mail"?"mail":"error"));
}

export async function setOrderStatus(workspace,lead,form) {
  const {db}=await cabinetWorkspace(workspace);
  const next_status=String(form.get("status") || "");
  const result=uuid.test(lead) && await db.rpc("set_shop_order_status",{workspace,lead,next_status});
  redirect(cabinetUrl("/crm/"+lead,workspace)+"&status="+(result && !result.error?"saved":"error"));
}
