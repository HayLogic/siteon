"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "../../../../../lib/admin";
import { uuid } from "../../../../../lib/admin-format";

export async function createSite(client, form) {
  const { db } = await requireAdmin();
  const template = String(form.get("template") ?? "");
  const title = String(form.get("name") ?? "").trim();
  const slug = String(form.get("subdomain") ?? "").trim().toLowerCase();
  if (!uuid.test(client)) redirect("/admin/clients");
  const errors={};
  if (!uuid.test(template)) errors.template="Ընտրեք վավեր շաբլոն։";
  if (!title || title.length>120) errors.name="Մուտքագրեք կայքի անունը՝ մինչև 120 նիշ։";
  if (!/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(slug)) errors.subdomain="Օգտագործեք մինչև 63 փոքրատառ լատինատառ, թիվ կամ ներքին գծիկ։";
  if (Object.keys(errors).length) return {errors};
  const { data, error } = await db.rpc("create_client_site", { client, template, title, slug, confirmed:form.get("confirmed")==="yes" });
  if (error?.code==="PT409") return {needsConfirmation:true,message:"Այս հաճախորդն արդեն ունի կայք։ Հաստատեք ևս մեկ կայքի ստեղծումը։"};
  if (error?.code==="23505") return {errors:{subdomain:"Ենթադոմենն արդեն օգտագործվում է։"}};
  if (error) return {message:"Չհաջողվեց ստեղծել կայքը։"};
  revalidatePath("/admin/clients");
  redirect(`/admin/sites/${data}`);
}

export async function changeSite(site, action, form) {
  const { db } = await requireAdmin();
  if (!uuid.test(site)) redirect("/admin/sites");
  let result;
  if (action === "archive") {
    result = await db.rpc("archive_draft_site",{site});
    revalidatePath("/admin/clients/[id]","page");
    revalidatePath("/cabinet","layout");
  }
  if (action === "suspend" || action === "unsuspend") {
    result = await db.rpc("set_site_suspension", { site, suspended: action === "suspend" });
  }
  if (action === "restore" && uuid.test(form.get("version"))) {
    result = await db.rpc("restore_site_version", { site, version: form.get("version") });
  }
  if (!result?.error && result && action !== "restore") revalidateTag("tenant:" + site, { expire: 0 });
  revalidatePath("/admin/sites");
  const saved = result && !result.error;
  const restored = saved && action === "restore" ? "&restored=" + crypto.randomUUID() : "";
  redirect(`/admin/sites/${site}?result=${saved ? "saved" : "error"}${restored}`);
}

export async function sendForReview(site,form) {
  const {db}=await requireAdmin();
  const slug=String(form.get("subdomain")??"").trim().toLowerCase();
  if (!uuid.test(site)) return {message:"Կայքը չի գտնվել։"};
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(slug)) return {errors:{subdomain:"Մուտքագրեք վավեր ենթադոմեն։"}};
  const {error}=await db.rpc("mark_onboarding_site_ready",{tenant:site,slug});
  if (error?.code==="23505") return {errors:{subdomain:"Ենթադոմենն արդեն օգտագործվում է։"}};
  if (error?.code==="PT422") return {message:"Փոխարինեք օրինակային տեքստերը նախքան ուղարկելը։"};
  if (error) return {message:"Տվյալները դեռ պատրաստ չեն ստուգման։"};
  redirect("/admin/sites/"+site+"?result=saved");
}

export async function changeLanguage(site,locale,operation) {
  const {db}=await requireAdmin();
  if (!uuid.test(site)) return {message:"Կայքը չի գտնվել։"};
  const {error}=await db.rpc("manage_site_language",{tenant:site,language:locale,operation});
  if (error) return {message:error.code==="PT422"?"Լրացրեք թարգմանությունը և փոխարինեք օրինակային տեքստերը։":"Չհաջողվեց փոխել լեզվի կարգավիճակը։"};
  revalidateTag("tenant:"+site,{expire:0});
  redirect(`/admin/sites/${site}?result=saved`);
}
