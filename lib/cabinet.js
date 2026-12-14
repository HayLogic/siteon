import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { getSupabase } from "./supabase/server";
import { records, uuid } from "./admin-format";

export const cabinetSession = cache(async () => {
  const db=await getSupabase();
  if (!db) return null;
  const {data}=await db.auth.getClaims();
  if (!data?.claims?.sub) return null;
  const role=records(await db.rpc("admin_role"));
  return ["owner","staff"].includes(role)?{db,userId:data.claims.sub}:null;
});

export async function requireCabinet() {
  const session=await cabinetSession();
  if (!session) redirect("/cabinet/login");
  return session;
}

export async function cabinetWorkspace(requested) {
  const session=await requireCabinet();
  const memberships=records(await session.db.from("workspace_members")
    .select("role,workspace:workspaces!inner(id,name)").eq("user_id",session.userId))
    .sort((a,b)=>a.workspace.name.localeCompare(b.workspace.name,"hy"));
  const membership=requested==null?memberships[0]:memberships.find(m=>m.workspace.id===requested);
  if (requested!=null && (typeof requested!=="string" || !uuid.test(requested) || !membership)) notFound();
  return {...session,memberships,workspace:membership?.workspace,role:membership?.role};
}

export function cabinetUrl(path,workspace,site) {
  const params=new URLSearchParams();
  if (workspace) params.set("workspace",workspace);
  if (site) params.set("site",site);
  return "/cabinet"+path+(params.size?"?"+params:"");
}
