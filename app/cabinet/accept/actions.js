"use server";

import { redirect } from "next/navigation";
import { getSupabase } from "../../../lib/supabase/server";
import { notificationDb } from "../../../lib/notifications/server";
import { uuid } from "../../../lib/admin-format";
import { cabinetUrl } from "../../../lib/cabinet";

export async function acceptInvite(form) {
  const invite=String(form.get("invite")??"");
  const password=String(form.get("password")??"");
  const failure={message:"Հրավերը վավեր չէ կամ ժամկետանց է։ Խնդրեք նոր հղում։"};
  const db=await getSupabase();
  const admin=notificationDb();
  if (!db || !admin || !uuid.test(invite)) return failure;
  const {data:target}=await admin.rpc("cabinet_invite_target",{invite});
  if (!target) return failure;

  const {data:session}=await db.auth.getUser();
  const signedIn=Boolean(session?.user?.email_confirmed_at && session.user.email?.toLowerCase()===target.email);
  if (!signedIn) {
    if (!target.existing && (password.length<12 || password.length>1024)) {
      return {errors:{password:"Օգտագործեք 12–1024 նիշ։"}};
    }
    const type=target.existing?"magiclink":"invite";
    const {data:link,error}=await admin.auth.admin.generateLink({type,email:target.email});
    if (error || !link?.properties?.hashed_token) return failure;
    const {error:verification}=await db.auth.verifyOtp({token_hash:link.properties.hashed_token,type});
    if (verification) return failure;
    if (!target.existing && (await db.auth.updateUser({password})).error) {
      await db.auth.signOut({scope:"local"});
      return failure;
    }
  }

  const {data:workspace,error}=await db.rpc("cabinet_accept_staff_invite",{invite});
  if (error) {
    if (!signedIn) await db.auth.signOut({scope:"local"});
    return failure;
  }
  redirect(cabinetUrl("",workspace));
}
