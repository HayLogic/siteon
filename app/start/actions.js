"use server";
import { after } from "next/server";
import { dispatchNotifications,notificationDb } from "../../lib/notifications/server";

import { createClient } from "@supabase/supabase-js";
import { cookies,headers } from "next/headers";
import { redirect } from "next/navigation";
import { supabaseConfig } from "../../lib/supabase/config";

import { requestFingerprint, utmKeys, verifyTurnstile } from "../../lib/turnstile";

export async function submitStart(form) {
  const config = supabaseConfig();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const secret = process.env.TURNSTILE_SECRET_KEY;
  const expectedHost = process.env.SITEON_INTAKE_HOST;
  const field = (name) => String(form.get(name) ?? "").trim();
  const name = field("name");
  const phone = field("phone");
  const email = field("email");
  const token = field("cf-turnstile-response");
  const plan = field("plan").slice(0,40);
  const industry = field("industry").slice(0,80);
  const instagram = field("instagram").slice(0,180);
  const address = field("address").slice(0,250);
  const tracking = Object.fromEntries(utmKeys.flatMap(key=>field(key)?[[key,field(key).slice(0,160)]]:[]));

  function result(status) {
    redirect(`/start?${new URLSearchParams({ ...tracking, ...(plan && {plan}), result:status })}`);
  }

  if (!config || !serviceKey || !secret || !expectedHost) result("unavailable");
  if (!name || name.length>120 || !/^\+?[0-9 ()-]{7,30}$/.test(phone)
    || !/^\+?[0-9]{7,15}$/.test(phone.replace(/[ ()-]/g,"")) || !email || email.length>254
    || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) || field("consent")!=="yes") result("invalid");
  if (!token || token.length>2048) result("captcha");

  if (!await verifyTurnstile(token,expectedHost,"siteon_start")) result("captcha");
  const fingerprint = requestFingerprint(await headers());
  const db = createClient(config.url,serviceKey,{auth:{autoRefreshToken:false,persistSession:false}});
  const {data:ticket,error} = await db.rpc("begin_onboarding",{
    lead_name:name,lead_phone:phone,lead_email:email,tracking,
    details:{plan,industry,instagram,address,consent_at:new Date().toISOString()},fingerprint,
  });
  if (error) result(error.code==="PT429"?"limited":"unavailable");
  const jar=await cookies();
  jar.set("siteon_onboarding",ticket,{httpOnly:true,sameSite:"lax",secure:(await headers()).get("x-forwarded-proto")==="https",
    path:"/start",maxAge:7*86400});
  after(()=>dispatchNotifications());
  redirect("/start/package");
}

export async function finishOnboarding(form) {
  const db=notificationDb();
  const ticket=(await cookies()).get("siteon_onboarding")?.value;
  if (!db || !ticket) redirect("/start");
  const {error}=await db.rpc("complete_onboarding",{ticket,selected_plan:String(form.get("plan")??""),
    version:String(form.get("version")??""),agreed:form.get("accepted")==="yes"});
  if (error) redirect("/start/package?error=1");
  after(()=>dispatchNotifications());
  redirect("/start/confirmation");
}
