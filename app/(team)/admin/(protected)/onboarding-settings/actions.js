"use server";
import { redirect } from "next/navigation";
import { requireAdmin } from "../../../../../lib/admin";

export async function saveOnboardingSettings(form) {
  const {db}=await requireAdmin();
  const field=name=>String(form.get(name)??"").trim();
  const {error}=await db.rpc("set_onboarding_settings",{version:field("version"),body:field("body"),
    idram:field("idram"),telcell:field("telcell"),bank:field("bank")});
  redirect("/admin/onboarding-settings?status="+(error?"error":"saved"));
}
