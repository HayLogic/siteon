"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "../../../../../lib/admin";
import { uuid } from "../../../../../lib/admin-format";

export async function createSite(client, form) {
  const { db } = await requireAdmin();
  const template = String(form.get("template") ?? "");
  const title = String(form.get("name") ?? "").trim();
  const slug = String(form.get("subdomain") ?? "").trim().toLowerCase();
  if (!uuid.test(client)) redirect("/admin/clients");
  if (!uuid.test(template) || !title || title.length > 120 || !/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(slug)) {
    redirect(`/admin/clients/${client}?result=error`);
  }
  const { data, error } = await db.rpc("create_client_site", { client, template, title, slug });
  if (error) redirect(`/admin/clients/${client}?result=${error.code === "23505" ? "duplicate" : "error"}`);
  revalidatePath("/admin/clients");
  redirect(`/admin/sites/${data}`);
}

export async function saveDraft(site, page, revision, blocks) {
  const { db } = await requireAdmin();
  if (!uuid.test(site) || !uuid.test(page) || !Number.isInteger(revision) || !Array.isArray(blocks)) {
    return { error: "invalid" };
  }
  const { error } = await db.rpc("save_site_page", { site, page, expected_revision: revision, content: blocks });
  if (error) return { error: error.code === "40001" ? "stale" : "invalid" };
  return { revision: revision + 1 };
}

export async function changeSite(site, action, form) {
  const { db } = await requireAdmin();
  if (!uuid.test(site)) redirect("/admin/sites");
  let result;
  if (action === "publish") result = await db.rpc("publish_client_site", { site });
  if (action === "suspend" || action === "unsuspend") {
    result = await db.rpc("set_site_suspension", { site, suspended: action === "suspend" });
  }
  if (action === "restore" && uuid.test(form.get("version"))) {
    result = await db.rpc("restore_site_version", { site, version: form.get("version") });
  }
  if (!result?.error && result && action !== "restore") revalidateTag("tenant:" + site, { expire: 0 });
  revalidatePath("/admin/sites");
  redirect(`/admin/sites/${site}?result=${result && !result.error ? "saved" : "error"}`);
}
