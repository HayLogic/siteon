"use server";

import { redirect } from "next/navigation";
import { getSupabase } from "../../../lib/supabase/server";
import { uuid } from "../../../lib/admin-format";
import { cabinetUrl } from "../../../lib/cabinet";

export async function acceptInvite(form) {
  const db=await getSupabase();
  const invite=String(form.get("invite")??"");
  const access_token=String(form.get("access")??"");
  const refresh_token=String(form.get("refresh")??"");
  const password=String(form.get("password")??"");
  if (password.length>1024 || (password && password.length<12)) return {errors:{password:"Օգտագործեք 12–1024 նիշ։"}};
  if (!db || !uuid.test(invite) || access_token.length>8192 || refresh_token.length>2048 ) return {message:"Չհաջողվեց ընդունել հրավերը։ Ստուգեք հղումն ու հաշիվը։"};
  const token_hash=String(form.get("hash")??"");
  if (token_hash) {
    const type=form.get("type");
    if (!["invite","magiclink"].includes(type) || !/^[a-z0-9_-]{20,256}$/i.test(token_hash)) return {message:"Չհաջողվեց ընդունել հրավերը։ Ստուգեք հղումն ու հաշիվը։"};
    const {error}=await db.auth.verifyOtp({token_hash,type});
    if (error) return {message:"Չհաջողվեց ընդունել հրավերը։ Ստուգեք հղումն ու հաշիվը։"};
  } else if (access_token || refresh_token) {
    if (!access_token || !refresh_token) return {message:"Չհաջողվեց ընդունել հրավերը։ Ստուգեք հղումն ու հաշիվը։"};
    const {error}=await db.auth.setSession({access_token,refresh_token});
    if (error) return {message:"Չհաջողվեց ընդունել հրավերը։ Ստուգեք հղումն ու հաշիվը։"};
  }
  const {data}=await db.auth.getUser();
  if (!data?.user?.email_confirmed_at) return {message:"Չհաջողվեց ընդունել հրավերը։ Ստուգեք հղումն ու հաշիվը։"};
  if (password) {
    const updated=await db.auth.updateUser({password});
    if (updated.error) return {errors:{password:"Ընտրեք այլ գաղտնաբառ և կրկին փորձեք։"}};
  }
  const {data:workspace,error}=await db.rpc("cabinet_accept_staff_invite",{invite});
  if (error) return {message:"Չհաջողվեց ընդունել հրավերը։ Ստուգեք հղումն ու հաշիվը։"};
  redirect(cabinetUrl("",workspace));
}
