"use server";

import { after } from "next/server";
import sharp from "sharp";
import { dispatchNotifications,notificationDb } from "../../../../lib/notifications/server";
import { redirect } from "next/navigation";
import { cabinetUrl,cabinetWorkspace } from "../../../../lib/cabinet";
import { uuid } from "../../../../lib/admin-format";

export async function schedulePlan(workspace,subscription,form) {
  const {db,role}=await cabinetWorkspace(workspace);
  const plan=String(form.get("plan")??"");
  const result=role==="owner" && uuid.test(subscription) && uuid.test(plan) &&
    await db.rpc("cabinet_schedule_plan",{subscription,plan});
  redirect(cabinetUrl("/billing",workspace)+"&status="+(result&&!result.error?"saved":"error"));
}

export async function submitPayment(workspace,invoice,form) {
  const {db,userId}=await cabinetWorkspace(workspace);
  const billing=cabinetUrl("/billing",workspace);
  if (!uuid.test(invoice)) redirect(billing+"&payment=error");
  const {data:payable}=await db.from("payments").select("id").eq("id",invoice)
    .eq("workspace_id",workspace).eq("status","pending").maybeSingle();
  if (!payable) redirect(billing+"&payment=error");

  const file=form.get("receipt");
  const storage=notificationDb()?.storage.from("payment-receipts");
  let path=null;
  if (file instanceof File && file.size) {
    const receipt=await readReceipt(file);
    if (!receipt) redirect(billing+"&payment=file");
    path=userId+"/"+invoice+"/"+crypto.randomUUID();
    const uploaded=await storage?.upload(path,receipt.bytes,{contentType:receipt.type});
    if (!uploaded || uploaded.error) redirect(billing+"&payment=error");
  }
  const {error}=await db.rpc("submit_payment_review",{invoice,receipt:path});
  if (error) {
    if (path && ["22023","42501","23505"].includes(error.code)) await storage.remove([path]);
    redirect(billing+"&payment=error");
  }
  after(()=>dispatchNotifications());
  redirect(billing+"&payment=submitted");
}

async function readReceipt(file) {
  if (file.size>5*1024*1024) return null;
  const bytes=Buffer.from(await file.arrayBuffer());
  if (bytes.subarray(0,5).toString()==="%PDF-") return {bytes,type:"application/pdf"};
  try {
    const {format}=await sharp(bytes,{limitInputPixels:25000000}).metadata();
    const types={jpeg:"image/jpeg",png:"image/png",webp:"image/webp"};
    return types[format]?{bytes,type:types[format]}:null;
  } catch {
    return null;
  }
}
