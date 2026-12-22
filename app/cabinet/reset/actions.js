"use server";

import { emailValid } from "../../../lib/forms/fields";
import { createHmac } from "node:crypto";
import { redirect } from "next/navigation";
import { authEmail,notificationDb } from "../../../lib/notifications/server";
import { getSupabase } from "../../../lib/supabase/server";

export async function resetPassword(form) {
  const token_hash=String(form.get("token")??"");
  if (token_hash) {
    const password=String(form.get("password")??"");
    const db=await getSupabase();
    if (password.length<12 || password.length>1024) return {errors:{password:"Օգտագործեք 12–1024 նիշ։"}};
    if (!db || !/^[a-z0-9_-]{20,256}$/i.test(token_hash)) return {message:"Բացեք նոր վերականգնման հղում։"};
    const verified=await db.auth.verifyOtp({token_hash,type:"recovery"});
    if (verified.error) return {message:"Հղումը վավեր չէ կամ ժամկետանց է։"};
    if ((await db.auth.updateUser({password})).error) return {errors:{password:"Ընտրեք այլ գաղտնաբառ և կրկին փորձեք։"}};
    await db.auth.signOut({scope:"local"});
    redirect("/cabinet/login");
  }
  const address=String(form.get("email")??"").trim().toLowerCase();
  if (!emailValid(address)) return {errors:{email:"Մուտքագրեք վավեր էլ․ հասցե։"}};
  const secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
  const db=notificationDb();
  if (db && secret) {
    const email_hash=createHmac("sha256",secret).update("password-reset:"+address).digest("hex");
    const {data}=await db.rpc("allow_cabinet_reset",{email_hash});
    if (data) await authEmail({to:address,type:"recovery",path:"/cabinet/reset"});
  }
  return {sent:true};
}
