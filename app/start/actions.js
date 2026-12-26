"use server";
import { after } from "next/server";
import { dispatchNotifications,notificationDb } from "../../lib/notifications/server";

import { cookies,headers } from "next/headers";
import { redirect } from "next/navigation";
import { emailValid,phoneValid,requiredError,versionValid } from "../../lib/forms/fields";
import { uuid } from "../../lib/admin-format";

import { requestFingerprint, verifyTurnstile } from "../../lib/turnstile";

import { utmValues } from "../../lib/utm";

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
  const industry = field("industry");
  const instagram = field("instagram").slice(0,180);
  const address = field("address");
  const tracking = utmValues(form);

  if (!db || !secret || !expectedHost) return {message:"Գրանցումը ժամանակավորապես հասանելի չէ։"};
  const errors={};
  if (!name || name.length>120) errors.name=name?"Օգտագործեք մինչև 120 նիշ։":requiredError;
  if (!address || address.length>250) errors.address=address?"Օգտագործեք մինչև 250 նիշ։":requiredError;
  if (!industry) errors.industry="Ընտրեք ձեր բիզնեսի ոլորտը։";
  if (!phoneValid(phone)) errors.phone=phone?"Մուտքագրեք վավեր հեռախոսահամար։":requiredError;
  if (!emailValid(email)) errors.email=email?"Մուտքագրեք վավեր էլ․ հասցե։":requiredError;
  if (!agreed || !versionValid(version)) errors.accepted="Կարդացեք և ընդունեք հրապարակված պայմանագիրը։";
  if (field("consent")!=="yes" || !versionValid(accepted_privacy)) errors.consent="Հաստատեք գաղտնիության համաձայնությունը։";
  if (!uuid.test(requestId)) return {message:"Թարմացրեք էջը և նորից փորձեք։"};
  if (Object.keys(errors).length) return {errors};
  if (!token || token.length>2048 || !await verifyTurnstile(token,expectedHost,"siteon_start")) {
    return {errors:{verification:"Կրկնեք անվտանգության ստուգումը։"}};
  }
  const fingerprint = requestFingerprint(await headers());
  const {data:ticket,error} = await db.rpc("register_start_offer",{
    request_id:requestId,lead_name:name,lead_phone:phone,lead_email:email,tracking,
    details:{industry,instagram,address,consent_at:new Date().toISOString()},fingerprint,version,agreed,accepted_privacy,
  });
  if (error?.code==="PT423") return {errors:{address:"Լրացրեք բիզնեսի հասցեն։"}};
  if (error?.code==="PT422") return {errors:{industry:"Ընտրեք հասանելի ոլորտ կամ «Այլ»։"}};
  if (error?.code==="PT429") return {errors:{phone:"Չափազանց շատ հայտեր։ Փորձեք ավելի ուշ։"}};
  if (error?.code==="22023") return {message:"Թարմացրեք էջը և ստուգեք հրապարակված պայմանագիրն ու գաղտնիության քաղաքականությունը։"};
  if (error) return {message:"Գրանցումը ժամանակավորապես հասանելի չէ։"};
  const jar=await cookies();
  jar.set("siteon_onboarding",ticket,{httpOnly:true,sameSite:"lax",secure:(await headers()).get("x-forwarded-proto")==="https",
    path:"/start",maxAge:7*86400});
  after(()=>dispatchNotifications());
  redirect("/start/confirmation");
}
