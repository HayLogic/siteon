import { inviteUrl } from "../invite-url";
import "server-only";
import { createClient } from "@supabase/supabase-js";
import { transferInstructions,walletInstructions } from "../payment-methods";
import { deliveryMethods,price } from "../shop/model";
import { brandedEmail } from "./brand-email";
import { invoiceLineText } from "../language-invoice";
import { amd,date } from "../admin-format";
import { periodLabel } from "../billing-period";
import { reportMonth } from "../monthly-reports";
import { supabaseConfig } from "../supabase/config";

export function notificationDb() {
  const config=supabaseConfig();
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  return config && key ? createClient(config.url,key,{auth:{persistSession:false,autoRefreshToken:false}}) : null;
}

async function send(url,headers,body) {
  try {
    const response=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json",...headers},
      body:JSON.stringify(body),signal:AbortSignal.timeout(7000)});
    return response.ok;
  } catch { return false; }
}

export async function telegramBotConnected() {
  const token=process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return false;
  try {
    const response=await fetch("https://api.telegram.org/bot"+token+"/getMe",{
      cache:"no-store",signal:AbortSignal.timeout(3000),
    });
    return response.ok && (await response.json()).ok===true;
  } catch { return false; }
}

export function telegram(chat,text,replyMarkup) {
  const token=process.env.TELEGRAM_BOT_TOKEN;
  return token && chat ? send("https://api.telegram.org/bot"+token+"/sendMessage",{}, {chat_id:chat,text,...(replyMarkup && {reply_markup:replyMarkup})}) : false;
}

export function email(to,subject,text,idempotency,html) {
  const key=process.env.RESEND_API_KEY;
  const from=process.env.RESEND_FROM_EMAIL;
  return key && from && to ? send("https://api.resend.com/emails",{
    Authorization:"Bearer "+key,...(idempotency && {"Idempotency-Key":idempotency}),
  },{from,to,subject,text,html:brandedEmail(text,html)}) : false;
}

export async function authEmail({to,type,path,invite}) {
  if (invite) {
    const configured=URL.parse(process.env.SITEON_CABINET_INVITE_ORIGIN || "");
    if (process.env.SITEON_LOCAL_HOSTS==="1" || (configured && configured.protocol!=="https:") || process.env.NODE_ENV==="development") return true;
    return email(to,"Հրավեր աշխատանքային տարածք · siteon.am",
      "Աշխատանքային տարածքին միանալու համար բացեք հղումը և ընդունեք հրավերը։\n\n"+inviteUrl(invite));
  }
  const db=notificationDb();
  const origin=URL.parse(process.env.SITEON_CABINET_INVITE_ORIGIN || "");
  if (!db || !origin || (origin.protocol!=="https:" && !(origin.protocol==="http:" &&
    ["localhost","127.0.0.1"].includes(origin.hostname))) || !process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) return false;
  const {data,error}=await db.auth.admin.generateLink({type,email:to});
  if (error || !data?.properties?.hashed_token) return false;
  const target=new URL(path,origin);
  if (invite) target.searchParams.set("invite",invite);
  target.hash=new URLSearchParams({token_hash:data.properties.hashed_token,type});
  const reset=type==="recovery";
  return email(to,reset?"Վերականգնել գաղտնաբառը · siteon.am":"Հրավեր աշխատանքային տարածք · siteon.am",
    (reset?"Նոր գաղտնաբառ սահմանելու համար բացեք հղումը։":"Աշխատանքային տարածքին միանալու համար բացեք հղումը և ընդունեք հրավերը։")+"\n\n"+target.href);
}

const htmlEscape=value=>String(value).replace(/[&<>"']/g,char=>({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;",
})[char]);

async function deliverBilling(details,job) {
  const subject=job.kind==="postpaid_notice"?"Առաջիկա վճարում · siteon.am":"Վճարման հիշեցում · siteon.am";
  const instructions=details.instructions || {};
  const lines=[subject,`Գումար՝ ${amd(details.amount)}`,`Վճարման ժամկետը՝ ${date(details.due)}`];
  if (details.line_items?.length>1) lines.push(...details.line_items.map(invoiceLineText));
  if (details.period_start) lines.push(`Սպասարկման շրջանը՝ ${periodLabel(details.period_start,details.due)}`);
  if (details.reference) lines.push(`Փոխանցման նպատակում նշեք՝ ${details.reference}`);
  if (job.kind==="postpaid_notice") lines.push("Վճարեք հաշիվը ստանալուց հետո։ Հաշվի կոդը կհայտնվի կաբինետում։");
  const wallets=walletInstructions(instructions);
  const transfers=transferInstructions(instructions).map(({label,details,number})=>[label,details,number].filter(Boolean).join(" · "));
  const text=[...lines,...transfers,...wallets.map(({label,value})=>label+" · "+value)].join("\n");
  const keyboard=wallets.map(({label,kind,value})=>[kind==="link"
    ? {text:`Վճարել ${label}-ով`,url:value}
    : {text:`Պատճենել ${label}-ի հաշիվը`,copy_text:{text:value}}]);
  if (await telegram(details.chat,text,keyboard.length?{inline_keyboard:keyboard}:undefined)) return true;
  const html=lines.map(line=>"<p>"+htmlEscape(line)+"</p>").join("")+wallets.map(({label,kind,value})=>kind==="link"
    ? `<p><a style="display:inline-block;padding:10px 16px;background:#603de9;color:#fff;border-radius:8px" href="${htmlEscape(value)}">Վճարել ${label}-ով</a></p>`
    : `<p>${label} · <code>${htmlEscape(value)}</code></p>`).join("")+
    transfers.map(line=>`<p style="white-space:pre-wrap">${htmlEscape(line)}</p>`).join("");
  return email(details.email,subject,text,"siteon-"+job.id,html);
}

export async function dispatchNotifications() {
  const db=notificationDb();
  if (!db || !process.env.TELEGRAM_BOT_TOKEN && !process.env.RESEND_API_KEY) return;
  const {data:jobs,error}=await db.rpc("claim_notifications");
  if (error) throw new Error("Unable to claim notification jobs");
  await Promise.all(jobs.map(async job=>{
    const {data:details,error}=job.kind==="shop_order"
      ? await db.rpc("shop_notification",{order_id:job.entity_id})
      : job.kind==="owner_invite"?await db.rpc("cabinet_invite_target",{invite:job.entity_id})
      : job.kind==="postpaid_notice"?await db.rpc("billing_notice_details",{notice:job.entity_id})
      : await db.rpc("notification_details",{kind:job.kind,entity:job.entity_id});
    let delivered=false;
    if (!error) {
      if (!details || details.skip) delivered=true;
      else if (job.kind==="shop_order") {
        const order=details.order;
        const rows=order.items.map(item=>[item.name,item.size,item.color].filter(Boolean).join(" · ")+" × "+item.qty);
        const text=["Նոր պատվեր · "+order.number,details.name,details.phone,deliveryMethods[order.method],
          ...rows,"Ընդամենը՝ "+price(order.total)].filter(Boolean).join("\n");
        delivered=await telegram(details.chat,text.slice(0,3800));
      } else if (job.kind==="owner_invite") {
        delivered=await authEmail({to:details.email,type:details.existing?"magiclink":"invite",
          path:"/cabinet/accept",invite:job.entity_id});
      } else if (job.kind==="monthly_report") {
        const subject="Ամսական հաշվետվություն · "+reportMonth(details.month);
        const origin=URL.parse(process.env.SITEON_CABINET_INVITE_ORIGIN || "");
        const url=new URL("/cabinet/login",origin?.protocol==="https:"?origin:"https://app.siteon.am");
        url.searchParams.set("report",job.entity_id);
        const m=details.metrics;
        const text=[subject,details.name,`Էջերի դիտումներ՝ ${m.visits} · Հայտեր՝ ${m.leads}`,
          `Զանգ՝ ${m.calls} · WhatsApp՝ ${m.whatsapp} · Viber՝ ${m.viber} · Telegram՝ ${m.telegram}`,
          !m.full_month && "Այս ամսվա համար ամբողջական տվյալներ չկան։",url.href].filter(Boolean).join("\n");
        delivered=await telegram(details.chat,text) || await email(details.email,subject,text,"siteon-"+job.id);
      } else if (["billing","postpaid_notice"].includes(job.kind)) {
        delivered=await deliverBilling(details,job);
      } else if (job.kind==="payment_review_requested") {
        delivered=await telegram(process.env.TELEGRAM_TEAM_CHAT_ID,
          ["Ստուգել վճարումը",details.workspace,details.reference,"https://app.siteon.am/admin/billing?status=awaiting"].join("\n"));
      } else if (["payment_review_confirmed","payment_review_rejected"].includes(job.kind)) {
        const subject=job.kind==="payment_review_confirmed"?"Վճարումը հաստատվել է":"Վճարումը չի հաստատվել";
        const text=[subject,`Հաշվի կոդը՝ ${details.reference}`,details.reason,
          "https://app.siteon.am/cabinet/billing"].filter(Boolean).join("\n");
        delivered=await telegram(details.chat,text) || await email(details.email,subject,text,"siteon-"+job.id);
      } else {
        const subject=job.kind==="lead_reminder"?"Հիշեցում․ անպատասխան հայտ":job.kind==="registration"?"Նոր գրանցում · siteon.am":"Նոր հայտ ձեր կայքից";
        const text=[subject,details.name,details.phone].filter(Boolean).join("\n");
        const chat=job.kind==="registration"?process.env.TELEGRAM_TEAM_CHAT_ID:details.chat;
        delivered=await telegram(chat,text) || await email(details.email,subject,text,"siteon-"+job.id);
      }
    }
    const stamp=await db.rpc("finish_notification",{job:job.id,lease:job.lease_id,delivered});
    if (stamp.error) throw new Error("Unable to finish notification job");
  }));
}
