"use server";

import sharp from "sharp";
import { editorPhotoMaxBytes,editorPhotoTypes } from "./image-formats";
import { parseThemeDesign } from "../tenant/theme";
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

export async function saveEditor(scope,site,drafts,emergency=false) {
  const {db}=await session(scope);
  if (!uuid.test(site) || !Array.isArray(drafts) || !drafts.length) return {error:"invalid"};
  const {data,error}=await db.rpc("save_editor_pages",{tenant:site,drafts,emergency});
  return error?{error:errorCode(error)}:{revisions:data};
}

export async function publishEditor(scope,site) {
  const {db}=await session(scope);
  if (!uuid.test(site)) return {error:"invalid"};
  const params=scope==="admin"?{site}:{tenant:site};
  const {error}=await db.rpc(scope==="admin"?"publish_client_site":"cabinet_publish",params);
  if (error) return {error:error.code==="PT424"?"faq":errorCode(error)};
  revalidateTag("tenant:"+site,{expire:0});
  return {published:true};
}

export async function uploadEditorPhoto(scope,site,form) {
  const {db}=await session(scope);
  return uploadImage(db,site,form,false);
}

export async function saveEditorTheme(scope,site,expected,value) {
  const {db}=await session(scope);
  const design=parseThemeDesign(value);
  if (!uuid.test(site) || (value!==null && !design)) return {error:"invalid"};
  if (scope!=="admin" && value && (Object.hasOwn(value,"tone") || Object.hasOwn(value,"font"))) return {error:"invalid"};
  const {error}=await db.rpc("save_editor_theme",{tenant:site,expected,design});
  if (error) return {error:errorCode(error)};
  const previous=parseThemeDesign(expected);
  const applied=scope==="admin" || (!previous?.tone && !previous?.font)?design:{
    ...design,palette:design?.palette || "default",
    ...(previous.tone && {tone:previous.tone}),...(previous.font && {font:previous.font}),
  };
  return {design:applied};
}

export async function saveEditorLogo(scope,site,expectedPath,form) {
  const {db}=await session(scope);
  if (!uuid.test(site)) return {error:"invalid"};
  const image=form ? await uploadImage(db,site,form,true) : null;
  if (image?.error) return image;
  const path=image?.image.path ?? null;
  const {error}=await db.rpc("save_editor_logo",{tenant:site,expected_path:expectedPath,new_path:path});
  return error ? {error:errorCode(error)} : {path};
}

async function uploadImage(db,site,form,logo) {
  const file=form.get("image");
  const config=supabaseConfig();
  const secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
  const logoFormats=["jpeg","png","webp"];
  const types=logo ? logoFormats.map(format=>"image/"+format) : editorPhotoTypes;
  if (!uuid.test(site) || !(file instanceof File) || !file.size || file.size>(logo?1048576:editorPhotoMaxBytes) ||
    !config || !secret || !types.includes(file.type)) return {error:"invalid"};
  try {
    const image=sharp(Buffer.from(await file.arrayBuffer()),{limitInputPixels:20000000});
    if (logo && !logoFormats.includes((await image.metadata()).format)) return {error:"invalid"};
    const size=logo?512:1600;
    const bytes=await image.rotate().resize({width:size,...(logo&&{height:size,fit:"inside"}),withoutEnlargement:true})
      .webp({quality:80}).toBuffer();
    const {data:path,error}=await db.rpc("cabinet_reserve_photo",{tenant:site,bytes:bytes.length});
    if(error) return {error:errorCode(error)};
    const storage=createClient(config.url,secret,{auth:{persistSession:false,autoRefreshToken:false}}).storage;
    const result=await storage.from("tenant-public").upload(path,bytes,{contentType:"image/webp",upsert:false});
    return result.error?{error:"invalid"}:{image:{path,alt:""}};
  } catch { return {error:"invalid"}; }
}
