import { redirect } from "next/navigation";
import { getSupabase } from "./supabase/server";

export async function teamSession() {
  const db = await getSupabase();
  if (!db) return null;
  const { data } = await db.auth.getClaims();
  if (!data?.claims?.sub) return null;
  const { data: role } = await db.rpc("admin_role");
  if (role !== "manager" && role !== "superadmin") return null;
  return { db, role, userId: data.claims.sub, verified: data.claims.aal === "aal2" };
}

export async function requireAdmin() {
  const session = await teamSession();
  if (!session) redirect("/admin/login");
  if (!session.verified) redirect("/admin/verify");
  const { data: support, error } = await session.db.rpc("current_support_session");
  if (error) throw new Error("Unable to verify support session", { cause: error });
  if (support) redirect("/admin/support");
  return session;
}
