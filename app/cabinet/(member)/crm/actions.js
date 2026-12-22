"use server";

import { authEmail } from "../../../../lib/notifications/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cabinetUrl,cabinetWorkspace } from "../../../../lib/cabinet";
import { emailValid,phoneValid } from "../../../../lib/forms/fields";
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
  const errors={};
  if (operation==="add" && (!field("name") || field("name").length>120)) errors.name="Մուտքագրեք անունը՝ մինչև 120 նիշ։";
  if (["add","merge"].includes(operation) && !phoneValid(field("phone"))) errors.phone="Մուտքագրեք վավեր հեռախոսահամար։";
  if ((operation==="invite" || (operation==="add" && field("email"))) && !emailValid(field("email"))) errors.email="Մուտքագրեք վավեր էլ․ հասցե։";
  if (operation==="add" && !["call","instagram_dm","walk_in"].includes(field("source"))) errors.source="Ընտրեք հայտի աղբյուրը։";
  if (["note","reminder"].includes(operation) && (!field("text") || field("text").length>(operation==="note"?2000:500))) errors.text="Մուտքագրեք թույլատրելի երկարությամբ տեքստ։";
  if (operation==="reminder" && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(field("due"))) errors.due="Մուտքագրեք վավեր ամսաթիվ և ժամ։";
  if (field("text").length>500 && operation==="tags") errors.text="Օգտագործեք մինչև 500 նիշ։";
  if (Object.keys(errors).length) return {errors};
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
  if (!result || result.error) {
    if (operation==="complete") redirect(target+"&status=error");
    if (result?.error?.code==="PT429") return {message:"Օգտատերերի սահմանաչափը լրացել է։"};
    if (result?.error?.code==="mail") return {message:"Չհաջողվեց ուղարկել հրավերի նամակը։"};
    return {message:"Չհաջողվեց պահպանել փոփոխությունը։"};
  }
  redirect(target+"&status=saved");
}

export async function setOrderStatus(workspace,lead,form) {
  const {db}=await cabinetWorkspace(workspace);
  const next_status=String(form.get("status") || "");
  const result=uuid.test(lead) && await db.rpc("set_shop_order_status",{workspace,lead,next_status});
  if (!result || result.error) return {errors:{status:"Այս կարգավիճակին անցնելը թույլատրված չէ։"}};
  redirect(cabinetUrl("/crm/"+lead,workspace)+"&status=saved");
}
