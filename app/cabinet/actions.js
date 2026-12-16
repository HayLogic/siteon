"use server";

import { redirect } from "next/navigation";
import { reportPath } from "../../lib/monthly-reports";
import { getSupabase } from "../../lib/supabase/server";

export async function signIn(form) {
  const db=await getSupabase();
  const email=String(form.get("email")??"").trim();
  const password=String(form.get("password")??"");
  const report=form.get("report");
  const failure=reportPath(report)==="/cabinet"?"/cabinet/login?error=1":"/cabinet/login?error=1&report="+report;
  if (!db || !email || email.length>254 || !password || password.length>1024) redirect(failure);
  const {error}=await db.auth.signInWithPassword({email,password});
  if (error) redirect(failure);
  await finishSignIn(db,report);
}

async function finishSignIn(db,report) {
  const { data }=await db.rpc("admin_role");
  if (!["owner","staff"].includes(data)) {
    await db.auth.signOut({scope:"local"});
    redirect("/cabinet/login?error=1");
  }
  redirect(reportPath(report));
}

export async function phoneOtp(form) {
  if (process.env.SITEON_CABINET_SMS_OTP!=="1") redirect("/cabinet/login");
  const db=await getSupabase();
  const phone=String(form.get("phone")??"").trim();
  const token=String(form.get("token")??"").trim();
  if (!db || !/^\+[1-9]\d{6,14}$/.test(phone)) redirect("/cabinet/login?error=1");
  if (form.get("mode")==="request") {
    const {error}=await db.auth.signInWithOtp({phone,options:{shouldCreateUser:false}});
    redirect(error?"/cabinet/login?error=1":"/cabinet/login?otp=1");
  }
  if (!/^\d{6}$/.test(token)) redirect("/cabinet/login?error=1&otp=1");
  const {error}=await db.auth.verifyOtp({phone,token,type:"sms"});
  if (error) redirect("/cabinet/login?error=1&otp=1");
  await finishSignIn(db);
}

export async function signOut() {
  const db=await getSupabase();
  await db?.auth.signOut({scope:"local"});
  redirect("/cabinet/login");
}
