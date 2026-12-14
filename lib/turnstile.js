import { createHmac } from "node:crypto";

export const utmKeys = ["utm_source","utm_medium","utm_campaign","utm_term","utm_content","utm_id"];

export async function verifyTurnstile(token, expectedHost, action) {
  const secret=process.env.TURNSTILE_SECRET_KEY;
  if (!secret || !token || token.length>2048 || !expectedHost) return false;
  try {
    const response=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{
      method:"POST",body:new URLSearchParams({secret,response:token}),
      cache:"no-store",signal:AbortSignal.timeout(5000),
    });
    if (!response.ok) return false;
    const result=await response.json();
    return result.success===true && result.hostname===expectedHost && result.action===action;
  } catch { return false; }
}

export function requestFingerprint(headers) {
  const secret=process.env.TURNSTILE_SECRET_KEY;
  const forwarded=headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  return secret && forwarded ? createHmac("sha256",secret).update(forwarded).digest("hex") : null;
}
