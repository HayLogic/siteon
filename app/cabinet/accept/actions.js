"use server";

import { redirect } from "next/navigation";
import { getSupabase } from "../../../lib/supabase/server";

export async function acceptInvite(form) {
  const db=await getSupabase();
  const access_token=String(form.get("access")??"");
  const refresh_token=String(form.get("refresh")??"");
  const password=String(form.get("password")??"");
  if (!db || !access_token || !refresh_token || access_token.length>8192 || refresh_token.length>2048 ||
    password.length<12 || password.length>1024) return {error:true};
  const {error}=await db.auth.setSession({access_token,refresh_token});
  if (error) return {error:true};
  const {data:role}=await db.rpc("admin_role");
  if (!["owner","staff"].includes(role)) {
    await db.auth.signOut({scope:"local"});
    return {error:true};
  }
  const updated=await db.auth.updateUser({password});
  if (updated.error) return {error:true};
  redirect("/cabinet");
}
