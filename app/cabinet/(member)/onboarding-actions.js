"use server";
import { redirect } from "next/navigation";
import { revalidateTag } from "next/cache";
import { cabinetUrl,cabinetWorkspace } from "../../../lib/cabinet";

export async function submitDetails(client) {
  const {db}=await cabinetWorkspace(client);
  const {error}=await db.rpc("submit_onboarding_details",{client});
  if (error) return {message:"Չհաջողվեց ուղարկել տվյալները ստուգման։"};
  redirect(cabinetUrl("",client));
}

export async function reviewSite(client,tenant,change,form) {
  const {db}=await cabinetWorkspace(client);
  const message=change?String(form.get("message")??"").trim():null;
  if (change && (!message || message.length>2000)) return {errors:{message:"Մուտքագրեք փոփոխությունը՝ մինչև 2000 նիշ։"}};
  const {error}=await db.rpc("review_onboarding_site",{tenant,message});
  if (error) return {message:"Նախադիտումը փոխվել է։ Վերադարձեք կաբինետ և թարմացրեք էջը։"};
  if (!change) revalidateTag("tenant:"+tenant,{expire:0});
  redirect(cabinetUrl("",client,tenant));
}
