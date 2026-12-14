"use server";

import { redirect } from "next/navigation";
import { teamSession } from "../../../lib/admin";
import { getSupabase } from "../../../lib/supabase/server";

export async function signIn(form) {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const db = await getSupabase();
  if (!db || !email || !password || email.length > 254 || password.length > 1024) {
    redirect("/admin/login?error=1");
  }
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) redirect("/admin/login?error=1");
  const session = await teamSession();
  if (!session) {
    await db.auth.signOut({ scope: "local" });
    redirect("/admin/login?error=1");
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

export async function verifyFactor(_, form) {
  const session = await teamSession();
  if (!session) redirect("/admin/login");
  const factorId = String(form.get("factorId") ?? "");
  const code = String(form.get("code") ?? "").trim();
  if (!/^[0-9]{6}$/.test(code) || !/^[a-f0-9-]{36}$/i.test(factorId)) return { error: true };
  const { error } = await session.db.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) return { error: true };
  redirect("/admin");
}
