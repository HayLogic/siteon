"use server";
import { revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "../../../../../../lib/admin";

export async function saveLegal(kind,form) {
  const {db}=await requireAdmin();
  const field=key=>String(form.get(key) ?? "").trim();
  const result=kind==="privacy"?await db.rpc("publish_marketing_privacy",{version:field("version"),body:field("body")}):
    await db.rpc("save_marketing_contacts",{email:field("email"),phone:field("phone").replace(/[ ()-]/g,""),
      whatsapp:field("whatsapp").replace(/[+ ()-]/g,""),telegram:field("telegram").replace(/^@/,"")});
  if (kind==="privacy" && !result.error) revalidateTag("start-offer",{expire:0});
  redirect("/admin/settings/legal?status="+(result.error?"invalid":"saved"));
}
