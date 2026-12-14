"use server";

import { createClient } from "@supabase/supabase-js";
import { revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import sharp from "sharp";
import { cabinetUrl, cabinetWorkspace } from "../../../../lib/cabinet";
import { uuid } from "../../../../lib/admin-format";
import { supabaseConfig } from "../../../../lib/supabase/config";

export async function editSite(workspace,site,operation,form) {
  const {db,role}=await cabinetWorkspace(workspace);
  const dest=cabinetUrl("/editor",workspace,site);
  if (role!=="owner" || !uuid.test(site)) redirect(dest+"&status=error");
  let result;
  if (operation==="publish") {
    result=await db.rpc("cabinet_publish",{tenant:site});
    if (!result.error) revalidateTag("tenant:"+site,{expire:0});
  } else if (operation==="request") {
    result=await db.rpc("cabinet_request_change",{tenant:site,message:String(form.get("message")??"")});
  } else {
    const draft=String(form.get("draft")??"");
    const revision=Number(form.get("revision"));
    const block_id=String(form.get("block")??"");
    if (!uuid.test(draft) || !Number.isInteger(revision) || !block_id) redirect(dest+"&status=error");
    let fields;
    try {
      fields=Object.fromEntries([...form].filter(([name])=>name.startsWith("content_")).map(([name,value])=>{
        const key=name.slice(8);
        return [key,["items","image"].includes(key)?JSON.parse(value):
          ["whatsapp","viber"].includes(key)?value==="true":String(value)];
      }));
      const photo=form.get("photo");
      if (photo instanceof File && photo.size) {
        const config=supabaseConfig();
        const secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
        if (!config || !secret || photo.size>800000 || !["image/png","image/jpeg","image/webp","image/avif"].includes(photo.type)) {
          throw Error("Photo unavailable");
        }
        const image=await sharp(Buffer.from(await photo.arrayBuffer()),{limitInputPixels:20000000})
          .rotate().resize({width:1600,withoutEnlargement:true}).webp({quality:80}).toBuffer();
        const slot=await db.rpc("cabinet_reserve_photo",{tenant:site,bytes:image.length});
        if (slot.error) throw Error("Photo quota");
        const storage=createClient(config.url,secret,{auth:{persistSession:false,autoRefreshToken:false}}).storage;
        const upload=await storage.from("tenant-public").upload(slot.data,image,{contentType:"image/webp",upsert:false});
        if (upload.error) throw Error("Upload failed");
        const asset={path:slot.data,alt:String(form.get("photo_alt")??"").trim().slice(0,160)};
        if (form.get("gallery")==="yes") fields.items=[...(fields.items||[]),asset];
        else fields.image=asset;
      }
    } catch { fields=null; }
    if (!fields) redirect(dest+"&status=error");
    result=await db.rpc("cabinet_save_block",{tenant:site,draft,revision,block_id,fields});
  }
  redirect(dest+"&status="+(result.error?.code==="PT429"?"limit":result.error?.code==="40001"?"stale":result.error?"error":"saved"));
}
