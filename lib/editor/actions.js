"use server";

import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";
import { revalidateTag } from "next/cache";
import { requireAdmin } from "../admin";
import { requireCabinet } from "../cabinet";
import { uuid } from "../admin-format";
import { supabaseConfig } from "../supabase/config";

async function session(scope) {
  return scope==="admin"?requireAdmin():requireCabinet();
}

function errorCode(error) {
  return error?.code==="40001"?"stale":error?.code==="PT422"?"placeholders":error?.code==="PT429"?"limit":"invalid";
}

export async function saveEditor(scope,site,page,revision,blocks,emergency=false) {
  const {db}=await session(scope);
  if (!uuid.test(site) || !uuid.test(page) || !Number.isInteger(revision) || !Array.isArray(blocks)) return {error:"invalid"};
  const {data,error}=await db.rpc("save_editor_draft",{tenant:site,draft:page,expected_revision:revision,blocks,emergency});
  return error?{error:errorCode(error)}:{revision:data};
}

export async function publishEditor(scope,site) {
  const {db}=await session(scope);
  if (!uuid.test(site)) return {error:"invalid"};
  const params=scope==="admin"?{site}:{tenant:site};
  const {error}=await db.rpc(scope==="admin"?"publish_client_site":"cabinet_publish",params);
  if (error) return {error:errorCode(error)};
  revalidateTag("tenant:"+site,{expire:0});
  return {published:true};
}

export async function uploadEditorPhoto(scope,site,form) {
  const {db}=await session(scope);
  const file=form.get("image");
  const config=supabaseConfig();
  const secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!uuid.test(site) || !(file instanceof File) || !file.size || file.size>3500000 ||
    !config || !secret || !["image/jpeg","image/png","image/webp","image/avif"].includes(file.type)) return {error:"invalid"};
  try {
    const bytes=await sharp(Buffer.from(await file.arrayBuffer()),{limitInputPixels:20000000})
      .rotate().resize({width:1600,withoutEnlargement:true}).webp({quality:80}).toBuffer();
    const {data:path,error}=await db.rpc("cabinet_reserve_photo",{tenant:site,bytes:bytes.length});
    if(error) return {error:errorCode(error)};
    const storage=createClient(config.url,secret,{auth:{persistSession:false,autoRefreshToken:false}}).storage;
    const result=await storage.from("tenant-public").upload(path,bytes,{contentType:"image/webp",upsert:false});
    return result.error?{error:"invalid"}:{image:{path,alt:""}};
  } catch { return {error:"invalid"}; }
}
