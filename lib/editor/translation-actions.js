"use server";

import { requireAdmin } from "../admin";
import { requireCabinet } from "../cabinet";
import { revalidatePath } from "next/cache";

export async function saveCatalogTranslation(scope,site,locale,form) {
  const {db}=await (scope==="admin"?requireAdmin():requireCabinet());
  const catalog={products:{},categories:{}};
  for (const [key,value] of form.entries()) {
    const [group,slug,field]=key.split(":");
    if (!Object.hasOwn(catalog,group) || !/^[a-z0-9][a-z0-9-]{0,69}$/.test(slug || "") ||
      !["name","short","description","sizes","colors"].includes(field) || typeof value!=="string") continue;
    const item=catalog[group][slug] ||= {};
    item[field]=["sizes","colors"].includes(field)?value.split(",").map(item=>item.trim()):value.trim();
  }
  const {error}=await db.rpc("save_language_catalog",{tenant:site,language:locale,translated:catalog});
  if (error) return {message:"Չհաջողվեց պահպանել խանութի թարգմանությունը։"};
  revalidatePath(scope==="admin"?`/admin/sites/${site}`:"/cabinet/editor");
  return {message:"Թարգմանությունը պահպանված է սևագրում։"};
}
