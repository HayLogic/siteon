"use server";

import { redirect } from "next/navigation";
import { cabinetUrl, cabinetWorkspace } from "../../../../lib/cabinet";
import { uuid } from "../../../../lib/admin-format";

export async function requestChange(workspace,site,form) {
  const {db,role}=await cabinetWorkspace(workspace);
  const dest=cabinetUrl("/editor",workspace,site);
  if (role!=="owner" || !uuid.test(site)) redirect(dest+"&status=error");
  const message=String(form.get("message")??"").trim();
  if (!message || message.length>2000) return {errors:{message:"Մուտքագրեք նկարագրությունը՝ մինչև 2000 նիշ։"}};
  const {error}=await db.rpc("cabinet_request_change",{tenant:site,message});
  if (error?.code==="PT429") return {message:"Փոփոխության հարցումների սահմանաչափը լրացել է։"};
  if (error) return {message:"Չհաջողվեց ուղարկել հարցումը։"};
  redirect(dest+"&status=saved");
}

export async function requestLanguage(workspace,site,locale) {
  if (!["ru","en"].includes(locale)) return {message:"Ընտրեք լեզուն։"};
  const {db,role}=await cabinetWorkspace(workspace);
  if (role!=="owner" || !uuid.test(site)) return {message:"Կայքը չի գտնվել։"};
  const {error}=await db.rpc("request_site_language",{tenant:site,language:locale});
  if (error) return {message:"Չհաջողվեց ուղարկել լեզվի հարցումը։"};
  redirect(cabinetUrl("/editor",workspace,site)+"&status=saved");
}
