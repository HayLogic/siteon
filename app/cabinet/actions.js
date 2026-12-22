"use server";

import { emailValid } from "../../lib/forms/fields";
import { redirect } from "next/navigation";
import { reportPath } from "../../lib/monthly-reports";
import { getSupabase } from "../../lib/supabase/server";

export async function signIn(form) {
  const db=await getSupabase();
  const email=String(form.get("email")??"").trim();
  const password=String(form.get("password")??"");
  const report=form.get("report");
  const errors={};
  if (!emailValid(email)) errors.email="Մուտքագրեք վավեր էլ․ հասցե։";
  if (!password || password.length>1024) errors.password="Մուտքագրեք գաղտնաբառը։";
  if (Object.keys(errors).length) return {errors};
  if (!db) return {message:"Մուտքը ժամանակավորապես հասանելի չէ։"};
  const {error}=await db.auth.signInWithPassword({email,password});
  if (error) return {errors:{password:"Էլ․ հասցեն կամ գաղտնաբառը սխալ է։"}};
  return finishSignIn(db,report);
}

async function finishSignIn(db,report) {
  const { data }=await db.rpc("admin_role");
  if (!["owner","staff"].includes(data)) {
    await db.auth.signOut({scope:"local"});
    return {message:"Այս հաշիվը կաբինետի մուտքի իրավունք չունի։"};
  }
  redirect(reportPath(report));
}

export async function phoneOtp(form) {
  if (process.env.SITEON_CABINET_SMS_OTP!=="1") redirect("/cabinet/login");
  const db=await getSupabase();
  const phone=String(form.get("phone")??"").trim();
  const token=String(form.get("token")??"").trim();
  if (!db) return {message:"Մուտքը ժամանակավորապես հասանելի չէ։"};
  if (!/^\+[1-9]\d{6,14}$/.test(phone)) return {errors:{phone:"Մուտքագրեք միջազգային հեռախոսահամար՝ + նշանով։"}};
  if (form.get("mode")==="request") {
    const {error}=await db.auth.signInWithOtp({phone,options:{shouldCreateUser:false}});
    if (error) return {errors:{phone:"Չհաջողվեց այս համարին կոդ ուղարկել։"}};
    redirect("/cabinet/login?otp=1");
  }
  if (!/^\d{6}$/.test(token)) return {errors:{token:"Մուտքագրեք 6 թվանշանանոց կոդը։"}};
  const {error}=await db.auth.verifyOtp({phone,token,type:"sms"});
  if (error) return {errors:{token:"Կոդը սխալ է կամ ժամկետանց։"}};
  return finishSignIn(db);
}

export async function signOut() {
  const db=await getSupabase();
  await db?.auth.signOut({scope:"local"});
  redirect("/cabinet/login");
}
