"use server";

import { revalidateTag } from "next/cache";
import { requireAdmin } from "../admin";
import { requireCabinet } from "../cabinet";
import { tenantTag } from "../tenant/published";
import { uuid } from "../admin-format";

export async function saveCatalog(scope,site,revision,products,categories) {
  const {db}=scope==="admin"?await requireAdmin():await requireCabinet();
  if (!uuid.test(site)) return {error:"invalid"};
  const {data,error}=await db.rpc("save_shop_catalog",{tenant:site,expected:revision,items:products,groups:categories});
  if (error) return {error:error.code==="40001"?"stale":error.code==="PT429"?"limit":"invalid"};
  revalidateTag(tenantTag(site),{expire:0});
  return {revision:data};
}
