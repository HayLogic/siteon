"use server";
import { emailValid,versionValid } from "../../../../../../lib/forms/fields";
import { revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "../../../../../../lib/admin";

export async function saveLegal(kind,form) {
  const {db}=await requireAdmin();
  const field=key=>String(form.get(key) ?? "").trim();
  const version=field("version"), body=field("body");
  const email=field("email"), phone=field("phone").replace(/[ ()-]/g,"");
  const whatsapp=field("whatsapp").replace(/[+ ()-]/g,""), telegram=field("telegram").replace(/^@/,"");
  const errors={};
  if (kind==="privacy") {
    if (!versionValid(version)) errors.version="Մուտքագրեք մինչև 40 նիշանոց վավեր տարբերակ։";
    if (!body || body.length>24000) errors.body="Մուտքագրեք տեքստ՝ մինչև 24 000 նիշ։";
  } else {
    if (email && !emailValid(email)) errors.email="Մուտքագրեք վավեր էլ․ հասցե։";
    if (phone && !/^\+[0-9]{7,15}$/.test(phone)) errors.phone="Մուտքագրեք միջազգային հեռախոսահամար՝ + նշանով։";
    if (whatsapp && !/^[0-9]{7,15}$/.test(whatsapp)) errors.whatsapp="Մուտքագրեք միայն հեռախոսահամարի թվանշանները։";
    if (telegram && !/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(telegram)) errors.telegram="Մուտքագրեք լատինատառով սկսվող 5–32 նիշանոց օգտանուն։";
  }
  if (Object.keys(errors).length) return {errors};
  const result=kind==="privacy"?await db.rpc("publish_marketing_privacy",{version,body}):
    await db.rpc("save_marketing_contacts",{email,phone,whatsapp,telegram});
  if (result.error?.code==="23505") return {errors:{version:"Այս տարբերակն արդեն գոյություն ունի։"}};
  if (result.error) return {message:"Չհաջողվեց պահպանել տվյալները։"};
  if (kind==="privacy") revalidateTag("start-offer",{expire:0});
  redirect("/admin/settings/legal?status=saved");
}
