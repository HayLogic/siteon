"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireAdmin } from "../../../../../../lib/admin";

export async function setTestData(form) {
  await requireAdmin();
  const jar=await cookies();
  jar.set("siteon_admin_test",form.get("include")==="yes"?"1":"0",{
    path:"/admin",httpOnly:true,sameSite:"lax",maxAge:365*86400,
  });
  redirect("/admin/settings/test-data");
}
