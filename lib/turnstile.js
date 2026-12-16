import { createHmac } from "node:crypto";

export const utmKeys = ["utm_source","utm_medium","utm_campaign","utm_term","utm_content","utm_id"];

const testSecrets = new Set([
  "1x0000000000000000000000000000000AA",
  "2x0000000000000000000000000000000AA",
  "3x0000000000000000000000000000000AA",
]);

export async function verifyTurnstile(token, expectedHost, action) {
  const secret=process.env.TURNSTILE_SECRET_KEY;
  const localTest = process.env.NODE_ENV === "development"
    && process.env.SITEON_LOCAL_HOSTS === "1"
    && testSecrets.has(secret);
  if (!secret || !token || token.length>2048 || (!localTest && !expectedHost)) return false;
  try {
    const response=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{
      method:"POST",body:new URLSearchParams({secret,response:token}),
      cache:"no-store",signal:AbortSignal.timeout(5000),
    });
    if (!response.ok) return false;
    const result=await response.json();
    return result.success === true && (localTest || (result.hostname === expectedHost && result.action === action));
  } catch { return false; }
}

export function requestFingerprint(headers) {
  const secret=process.env.TURNSTILE_SECRET_KEY;
  const forwarded=headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  return secret && forwarded ? createHmac("sha256",secret).update(forwarded).digest("hex") : null;
}
