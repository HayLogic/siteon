import { phoneValid } from "../../../../lib/forms/fields";
import { after } from "next/server";
import { dispatchNotifications } from "../../../../lib/notifications/server";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { createClient } from "@supabase/supabase-js";
import { classifyHost } from "../../../../lib/tenant/host";
import { supabaseConfig } from "../../../../lib/supabase/config";
import { requestFingerprint, utmKeys, verifyTurnstile } from "../../../../lib/turnstile";

const contactEvents = ["call","whatsapp","viber","telegram"];

function eventFingerprint(headers, key, namespace) {
  const header = process.env.VERCEL === "1" ? "x-vercel-forwarded-for" : "x-forwarded-for";
  const ip = headers.get(header)?.split(",").at(-1)?.trim() || "";
  const version = isIP(ip);
  const source = version === 6 ? new URL(`http://[${ip}]`).hostname : version === 4 ? ip : "unknown";
  return createHmac("sha256", key).update(namespace + ":" + source).digest("hex");
}

export async function POST(request,{params}) {
  const result = (status,message,errors) => Response.json({message,errors},{status,headers:{"Cache-Control":"no-store"}});
  const host=request.headers.get("host")?.toLowerCase();
  const origin=URL.parse(request.headers.get("origin") || "");
  if (!origin || origin.host!==host) return result(403,"invalid");
  if (Number(request.headers.get("content-length"))>8192) return result(413,"invalid");
  const config=supabaseConfig();
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!config || !key) return result(503,"unavailable");

  const {site,version}=await params;
  let payload;
  try {
    const raw=await request.text();
    if (raw.length>8192) return result(413,"invalid");
    payload=JSON.parse(raw);
  } catch { return result(400,"invalid"); }
  if (!payload || typeof payload!=="object") return result(400,"invalid");
  const db=createClient(config.url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  if (payload.event==="view") {
    if (typeof payload.slug!=="string" || payload.slug.length>300 || !["hy","ru","en"].includes(payload.locale))
      return result(400,"invalid");
    const {error}=await db.rpc("track_tenant_view",{tenant:site,revision:version,slug:payload.slug,locale:payload.locale,
      fingerprint:eventFingerprint(request.headers,key,"tenant-view")});
    if (error?.code==="PT429") return result(429,"limited");
    return error ? result(400,"invalid") : new Response(null,{status:204});
  }
  if (contactEvents.includes(payload.event)) {
    const {error}=await db.rpc("track_tenant_contact",{tenant:site,revision:version,event:payload.event,
      fingerprint:eventFingerprint(request.headers,key,"tenant-contact")});
    if (error?.code==="PT429") return Response.json({message:"limited"},{status:429,
      headers:{"Cache-Control":"no-store","Retry-After":"60"}});
    return error ? result(400,"invalid") : new Response(null,{status:204});
  }

  if (payload.event==="shop_order") {
    const details=payload.details;
    if (!details || !Array.isArray(payload.items) ||
      typeof payload.token!=="string" || typeof payload.requestId!=="string" ||
      !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(payload.requestId)) return result(400,"invalid");
    const errors=leadErrors(details);
    if (!["delivery","pickup"].includes(details.method)) errors.method="Ընտրեք ստացման եղանակը։";
    if (details.method==="delivery" && (typeof details.address!=="string" || !details.address.trim() || details.address.length>300)) errors.address="Մուտքագրեք առաքման հասցեն՝ մինչև 300 նիշ։";
    if (typeof details.comment!=="string" || details.comment.length>1000) errors.comment="Գրեք մինչև 1000 նիշ։";
    if (Object.keys(errors).length) return result(400,"invalid",errors);
    const tenantHost=classifyHost(host,process.env.SITEON_LOCAL_HOSTS==="1" || process.env.NODE_ENV==="development");
    if (tenantHost?.kind!=="tenant" || !await verifyTurnstile(payload.token,tenantHost.hostname,"siteon_shop")) {
      return result(400,"captcha");
    }
    const tracking=Object.fromEntries(utmKeys.flatMap(key=>
      typeof payload.utm?.[key]==="string" && payload.utm[key].trim()?[[key,payload.utm[key].trim().slice(0,160)]]:[]));
    const {data,error}=await db.rpc("submit_shop_order",{tenant:site,version,details,items:payload.items,tracking,
      fingerprint:eventFingerprint(request.headers,key,"shop-order"),request_id:payload.requestId});
    if (error) return result(error.code==="PT429"?429:400,error.code==="PT429"?"limited":"invalid");
    after(()=>dispatchNotifications());
    return Response.json(data,{status:201,headers:{"Cache-Control":"no-store"}});
  }

  const name=typeof payload.name==="string"?payload.name.trim():"";
  const phone=typeof payload.phone==="string"?payload.phone.trim():"";
  const token=typeof payload.token==="string"?payload.token:"";
  if (payload.event!=="lead" || typeof payload.slug!=="string" || payload.slug.length>300 ||
      !["hy","ru","en"].includes(payload.locale)) return result(400,"invalid");
  const errors=leadErrors({name,phone,consent:payload.consent});
  if (typeof payload.message!=="string" || payload.message.length>1000) errors.message="Գրեք մինչև 1000 նիշ։";
  if (Object.keys(errors).length) return result(400,"invalid",errors);

  const tenantHost=classifyHost(host,process.env.SITEON_LOCAL_HOSTS==="1" || process.env.NODE_ENV==="development");
  if (tenantHost?.kind!=="tenant" || !await verifyTurnstile(token,tenantHost.hostname,"siteon_tenant"))
    return result(400,"captcha");
  const tracking=Object.fromEntries(utmKeys.flatMap(key=>
    typeof payload.utm?.[key]==="string" && payload.utm[key].trim() ? [[key,payload.utm[key].trim().slice(0,160)]] : []));
  const {error}=await db.rpc("submit_tenant_lead",{tenant:site,revision:version,slug:payload.slug,locale:payload.locale,
    lead_name:name,lead_phone:phone,message:payload.message,tracking,fingerprint:requestFingerprint(request.headers)});
  if (error) return result(error.code==="PT429"?429:400,error.code==="PT429"?"limited":"invalid");
  after(()=>dispatchNotifications());
  return result(201,"sent");
}

function leadErrors({name,phone,consent}) {
  const errors={};
  if (typeof name!=="string" || !name.trim() || name.length>120) errors.name="Մուտքագրեք անունը՝ մինչև 120 նիշ։";
  if (typeof phone!=="string" || !phoneValid(phone.trim())) errors.phone="Մուտքագրեք վավեր հեռախոսահամար։";
  if (consent!==true) errors.consent="Նշեք համաձայնության վանդակը։";
  return errors;
}
