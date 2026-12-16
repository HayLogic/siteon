import { notificationDb,telegram } from "../../../../lib/notifications/server";

export async function POST(request) {
  const secret=process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!secret || request.headers.get("x-telegram-bot-api-secret-token")!==secret) return new Response(null,{status:401});
  const update=await request.json();
  const match=/^\/start ([0-9a-f-]{36})$/i.exec(update.message?.text || "");
  if (!match || update.message.chat?.type!=="private") return new Response(null,{status:204});
  const chat=String(update.message.chat.id);
  const db=notificationDb();
  if (!db) return new Response(null,{status:503});
  const {data,error}=await db.rpc("telegram_confirm",{token:match[1],chat});
  if (error) return new Response(null,{status:503});
  await telegram(chat,data?"Telegram ծանուցումները միացված են։":"Հղումն այլևս վավեր չէ։ Նոր հղում ստեղծեք կաբինետում։");
  return new Response(null,{status:204});
}
