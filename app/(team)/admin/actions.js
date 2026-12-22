"use server";

import { emailValid } from "../../../lib/forms/fields";
import { redirect } from "next/navigation";
import { teamSession } from "../../../lib/admin";
import { getSupabase } from "../../../lib/supabase/server";

export async function signIn(form) {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const db = await getSupabase();
  const errors={};
  if (!emailValid(email)) errors.email="Մուտքագրեք վավեր էլ․ հասցե։";
  if (!password || password.length>1024) errors.password="Մուտքագրեք գաղտնաբառը։";
  if (Object.keys(errors).length) return {errors};
  if (!db) return {message:"Մուտքը ժամանակավորապես հասանելի չէ։"};
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) return {errors:{password:"Էլ․ հասցեն կամ գաղտնաբառը սխալ է։"}};
  const session = await teamSession();
  if (!session) {
    await db.auth.signOut({ scope: "local" });
    return {message:"Այս հաշիվը կառավարման մուտքի իրավունք չունի։"};
  }
  redirect(session.verified ? "/admin" : "/admin/verify");
}

export async function signOut() {
  const db = await getSupabase();
  await db?.auth.signOut({ scope: "local" });
  redirect("/admin/login");
}

export async function enrollFactor() {
  const session = await teamSession();
  if (!session || session.verified) return { error: true };
  const mfa = session.db.auth.mfa;
  const { data: factors, error: listError } = await mfa.listFactors();
  if (listError || factors.totp.length) return { error: true };
  for (const factor of factors.all.filter(factor => factor.factor_type === "totp" && factor.status === "unverified")) {
    const { error } = await mfa.unenroll({ factorId: factor.id });
    if (error) return { error: true };
  }
  const { data, error } = await mfa.enroll({ factorType: "totp", issuer: "siteon.am" });
  if (error) return { error: true };
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

export async function verifyFactor(form) {
  const session = await teamSession();
  if (!session) redirect("/admin/login");
  const factorId = String(form.get("factorId") ?? "");
  const code = String(form.get("code") ?? "").trim();
  if (!/^[0-9]{6}$/.test(code)) return {errors:{code:"Մուտքագրեք 6 թվանշանանոց կոդը։"}};
  if (!/^[a-f0-9-]{36}$/i.test(factorId)) return {message:"Նորից բացեք նույնականացման էջը։"};
  const { error } = await session.db.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) return {errors:{code:"Կոդը սխալ է կամ ժամկետանց։"}};
  redirect("/admin");
}
