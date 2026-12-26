"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "../../../../../lib/admin";
import { clientStatuses, uuid } from "../../../../../lib/admin-format";

export async function saveClient(client, action, form) {
  const { db } = await requireAdmin();
  if (!uuid.test(client)) redirect("/admin/clients");
  let result;
  if (action === "profile") {
    const status = String(form.get("status") ?? "");
    const manager = String(form.get("manager") ?? "");
    if (!Object.hasOwn(clientStatuses,status)) return {errors:{status:"Ընտրեք վավեր կարգավիճակ։"}};
    if (manager && !uuid.test(manager)) return {errors:{manager:"Ընտրեք վավեր մենեջեր։"}};
    {
      result = await db.rpc("update_workspace", { client, new_status: status, manager: manager || null });
    }
  } else if (action === "plan") {
    const plan = String(form.get("plan") ?? "");
    const subscription = String(form.get("subscription") ?? "");
    if (!uuid.test(plan)) return {errors:{plan:"Ընտրեք վավեր փաթեթ։"}};
    if (uuid.test(subscription)) result = await db.rpc("schedule_plan", { client, plan, subscription });
  } else if (action === "note") {
    const message = String(form.get("text") ?? "").trim();
    if (!message || message.length>2000) return {errors:{text:"Մուտքագրեք նշումը՝ մինչև 2000 նիշ։"}};
    result = await db.rpc("add_client_note", { client, message });
  }
  revalidatePath("/admin/clients");
  if (action==="plan" && result?.error?.code==="22023") return {errors:{plan:"Այս փաթեթը հասանելի չէ բաժանորդագրության համար։"}};
  if (!result || result.error) return {message:"Չհաջողվեց պահպանել փոփոխությունը։"};
  redirect(`/admin/clients/${client}?result=saved`);
}

export async function confirmHandover(client, form) {
  const { db } = await requireAdmin();
  if (!uuid.test(client)) redirect("/admin/clients");
  const handover_date = String(form.get("handover_date") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(handover_date) || form.get("confirm")!=="yes") {
    return {errors:{handover_date:"Ընտրեք և հաստատեք հանձնման ամսաթիվը։"}};
  }
  const {error}=await db.rpc("confirm_client_handover",{client,handover_date});
  if (error?.code==="22023" || error?.code==="22008") {
    return {errors:{handover_date:"Ընտրեք այսօրվա կամ վերջին 30 օրերի հանձնման ամսաթիվը։"}};
  }
  if (error?.code==="PT409") return {message:"Հանձնումն արդեն հաստատվել է կամ կայքը դեռ հրապարակված չէ։"};
  if (error) return {message:"Չհաջողվեց հաստատել հանձնումը։"};
  revalidatePath("/admin");
  revalidatePath("/cabinet","layout");
  redirect(`/admin/clients/${client}?result=saved`);
}
