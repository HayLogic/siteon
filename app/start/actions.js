"use server";
import { after } from "next/server";
import { dispatchNotifications,notificationDb } from "../../lib/notifications/server";

import { cookies,headers } from "next/headers";
import { redirect } from "next/navigation";
import { uuid } from "../../lib/admin-format";

import { requestFingerprint, utmKeys, verifyTurnstile } from "../../lib/turnstile";

export async function submitStart(form) {
  const db = notificationDb();
  const secret = process.env.TURNSTILE_SECRET_KEY;
  const expectedHost = process.env.SITEON_INTAKE_HOST;
  const field = (name) => String(form.get(name) ?? "").trim();
  const name = field("name");
  const phone = field("phone");
  const email = field("email");
  const token = field("cf-turnstile-response");
  const requestId = field("request_id");
  const version = field("version");
  const accepted_privacy = field("privacy_version");
  const agreed = form.get("accepted")==="yes";
  const industry = field("industry").slice(0,80);
  const instagram = field("instagram").slice(0,180);
  const address = field("address").slice(0,250);
  const tracking = Object.fromEntries(utmKeys.flatMap(key=>field(key)?[[key,field(key).slice(0,160)]]:[]));

  function result(status) {
    redirect(`/start?${new URLSearchParams({ ...tracking, result:status })}`);
  }

  if (!db || !secret || !expectedHost) result("unavailable");
  if (!agreed || !uuid.test(requestId) || !/^[A-Za-z0-9._-]{1,40}$/.test(version) || !/^[A-Za-z0-9._-]{1,40}$/.test(accepted_privacy) || !name || name.length>120 || !/^\+?[0-9 ()-]{7,30}$/.test(phone)
    || !/^\+?[0-9]{7,15}$/.test(phone.replace(/[ ()-]/g,"")) || !email || email.length>254
    || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) || field("consent")!=="yes") result("invalid");
  if (!token || token.length>2048) result("captcha");

  if (!await verifyTurnstile(token,expectedHost,"siteon_start")) result("captcha");
  const fingerprint = requestFingerprint(await headers());
  const {data:ticket,error} = await db.rpc("register_start_offer",{
    request_id:requestId,lead_name:name,lead_phone:phone,lead_email:email,tracking,
    details:{industry,instagram,address,consent_at:new Date().toISOString()},fingerprint,version,agreed,accepted_privacy,
  });
  if (error) result(error.code==="PT429"?"limited":"unavailable");
  const jar=await cookies();
  jar.set("siteon_onboarding",ticket,{httpOnly:true,sameSite:"lax",secure:(await headers()).get("x-forwarded-proto")==="https",
    path:"/start",maxAge:7*86400});
  after(()=>dispatchNotifications());
  redirect("/start/confirmation");
}
