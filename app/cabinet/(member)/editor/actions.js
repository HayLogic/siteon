"use server";

import { redirect } from "next/navigation";
import { cabinetUrl, cabinetWorkspace } from "../../../../lib/cabinet";
import { uuid } from "../../../../lib/admin-format";

export async function requestChange(workspace,site,form) {
  const {db,role}=await cabinetWorkspace(workspace);
  const dest=cabinetUrl("/editor",workspace,site);
  if (role!=="owner" || !uuid.test(site)) redirect(dest+"&status=error");
  const {error}=await db.rpc("cabinet_request_change",{tenant:site,message:String(form.get("message")??"")});
  redirect(dest+"&status="+(error?.code==="PT429"?"limit":error?"error":"saved"));
}
