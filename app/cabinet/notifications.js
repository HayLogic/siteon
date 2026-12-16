"use server";

import { redirect } from "next/navigation";
import { cabinetWorkspace } from "../../lib/cabinet";

export async function connectTelegram(workspace) {
  const {db,role}=await cabinetWorkspace(workspace);
  const bot=process.env.TELEGRAM_BOT_USERNAME;
  if (role!=="owner" || !/^[a-zA-Z0-9_]{5,32}$/.test(bot||"")) return;
  const {data,error}=await db.rpc("telegram_connect",{workspace});
  if (!error) redirect("https://t.me/"+bot+"?start="+data);
}
