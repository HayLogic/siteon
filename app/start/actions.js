"use server";

import { createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { supabaseConfig } from "../../lib/supabase/config";

const utmKeys = ["utm_source","utm_medium","utm_campaign","utm_term","utm_content","utm_id"];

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
    || !/^\+?[0-9]{7,15}$/.test(phone.replace(/[ ()-]/g,"")) || email.length>254
    || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) || field("consent")!=="yes") result("invalid");
  if (!token || token.length>2048) result("captcha");

  let check;
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{
      method:"POST",
      body:new URLSearchParams({ secret, response:token }),
      cache:"no-store",
      signal:AbortSignal.timeout(5000),
    });
    if (response.ok) check = await response.json();
  } catch {
    // An unverified response cannot submit a lead.
  }
  if (!check?.success || check.hostname!==expectedHost || check.action!=="siteon_start") result("captcha");

  const forwarded = (await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim();
  const fingerprint = forwarded ? createHmac("sha256",secret).update(forwarded).digest("hex") : null;
  const db = createClient(config.url,serviceKey,{auth:{autoRefreshToken:false,persistSession:false}});
  const {error} = await db.rpc("submit_start_lead",{
    lead_name:name,lead_phone:phone,lead_email:email,tracking,
    details:{plan,industry,instagram,address,consent_at:new Date().toISOString()},fingerprint,
  });
  result(error ? (error.code==="PT429"?"limited":"unavailable") : "sent");
}
