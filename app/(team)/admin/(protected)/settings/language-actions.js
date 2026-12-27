"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "../../../../../lib/admin";

export async function updateLanguageRate(form) {
  const {db,role}=await requireAdmin();
  const value=String(form.get("price") ?? "");
  if (role!=="superadmin" || !/^\d{1,7}$/.test(value) || Number(value)>1000000) return {errors:{price:"Մուտքագրեք վավեր գումար։"}};
  const {error}=await db.rpc("set_language_addon_rate",{price:Number(value)});
  if (error) return {message:"Չհաջողվեց պահպանել գինը։"};
  revalidatePath("/admin/settings");
  return {message:"Նոր լեզուների գինը պահպանված է։"};
}
