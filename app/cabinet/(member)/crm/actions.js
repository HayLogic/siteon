"use server";

import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cabinetUrl,cabinetWorkspace } from "../../../../lib/cabinet";
import { uuid } from "../../../../lib/admin-format";
import { supabaseConfig } from "../../../../lib/supabase/config";

export async function moveLead(workspace,lead,stage) {
  if (![workspace,lead,stage].every(id=>uuid.test(id))) return false;
  const {db}=await cabinetWorkspace(workspace);
  const {error}=await db.rpc("cabinet_lead_action",{workspace,lead,operation:"move",payload:{stage}});
  if (!error) revalidatePath("/cabinet/crm");
  return !error;
}

export async function crmAction(workspace,lead,operation,form) {
  const {db,role}=await cabinetWorkspace(workspace);
  const field=key=>String(form.get(key)??"").trim();
  let result;
  if (operation==="invite" && role==="owner") {
    const email=field("email").toLowerCase();
    const config=supabaseConfig();
    const secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
    const origin=URL.parse(process.env.SITEON_CABINET_INVITE_ORIGIN || "");
    if (!config || !secret || !origin || (origin.protocol!=="https:" &&
      !(origin.protocol==="http:" && ["localhost","127.0.0.1"].includes(origin.hostname)))) {
      result={error:{code:"mail"}};
    } else {
      result=await db.rpc("cabinet_invite_staff",{workspace,email});
      if (!result.error && result.data.invite) {
        const link=new URL("/cabinet/accept",origin);
        link.searchParams.set("invite",result.data.invite);
        const auth={persistSession:false,autoRefreshToken:false,flowType:"implicit"};
        if (result.data.existing) {
          const publicClient=createClient(config.url,config.key,{auth});
          result=await publicClient.auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo:link.href}});
        } else {
          const service=createClient(config.url,secret,{auth});
          result=await service.auth.admin.inviteUserByEmail(email,{redirectTo:link.href});
        }
      }
    }
  } else if (operation==="merge") {
    result=await db.rpc("cabinet_merge_contacts",{workspace,phone:field("phone")});
  } else if (["add","note","tags","reminder","complete"].includes(operation)) {
    const due=field("due");
    const payload={name:field("name"),phone:field("phone"),email:field("email"),source:field("source"),
      text:field("text"),task:field("task"),due:/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(due)?due+":00+04:00":null};
    result=await db.rpc("cabinet_lead_action",{workspace,lead,operation,payload});
  }
  revalidatePath("/cabinet/crm");
  const target=cabinetUrl("/crm"+(lead&&uuid.test(lead)?"/"+lead:""),workspace);
  redirect(target+"&status="+(result&&!result.error?"saved":result?.error?.code==="PT429"?"limit":
    result?.error?.code==="mail"?"mail":"error"));
}
