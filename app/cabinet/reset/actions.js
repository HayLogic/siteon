"use server";

import { createHmac } from "node:crypto";
import { redirect } from "next/navigation";
import { authEmail,notificationDb } from "../../../lib/notifications/server";
import { getSupabase } from "../../../lib/supabase/server";

export async function resetPassword(_,form) {
  const token_hash=String(form.get("token")??"");
  if (token_hash) {
    const password=String(form.get("password")??"");
    const db=await getSupabase();
    if (!db || password.length<12 || password.length>1024 || !/^[a-z0-9_-]{20,256}$/i.test(token_hash)) return {error:true};
    const verified=await db.auth.verifyOtp({token_hash,type:"recovery"});
    if (verified.error || (await db.auth.updateUser({password})).error) return {error:true};
    await db.auth.signOut({scope:"local"});
    redirect("/cabinet/login");
  }
  const address=String(form.get("email")??"").trim().toLowerCase();
  const secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
  const db=notificationDb();
  if (db && secret && address.length<=254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
    const email_hash=createHmac("sha256",secret).update("password-reset:"+address).digest("hex");
    const {data}=await db.rpc("allow_cabinet_reset",{email_hash});
    if (data) await authEmail({to:address,type:"recovery",path:"/cabinet/reset"});
  }
  return {sent:true};
}
