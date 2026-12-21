import { notFound,redirect } from "next/navigation";
import { requireAdmin } from "../../../../../../lib/admin";
import { defaultPrivacy } from "../../../../../../lib/tenant/privacy";

async function publish(form) {
  "use server";
  const {db,role}=await requireAdmin();
  if (role!=="superadmin") notFound();
  const {error}=await db.rpc("publish_tenant_privacy",{
    version:String(form.get("version") ?? "").trim(),body:String(form.get("body") ?? "").trim(),
  });
  redirect("/admin/settings/tenant-privacy?status="+(error?"invalid":"saved"));
}

export default async function TemplateSettings({searchParams}) {
  const {db,role}=await requireAdmin();
  if (role!=="superadmin") notFound();
  const [{data:template},{status}]=await Promise.all([db.rpc("tenant_privacy_template"),searchParams]);
  return <>
    <h1>Հաճախորդների գաղտնիության ձևանմուշ</h1>
    {status==="saved" && <p role="status">Տարբերակը հրապարակված է։</p>}
    {status==="invalid" && <p role="alert">Ստուգեք տեքստը և նշեք նոր տարբերակ։</p>}
    <form className="card admin-form" action={publish}>
      <p>Ընթացիկ տարբերակ՝ {template?.version || "Սկզբնական ձևանմուշ"}։ Պահեք {"{business}"} դաշտը՝ բիզնեսի անունը տեղադրելու համար։</p>
      <label>Նոր տարբերակ<input name="version" required maxLength={40}/></label>
      <label>Հրապարակվող տեքստ<textarea name="body" required rows={15} maxLength={24000} defaultValue={template?.body || defaultPrivacy}/></label>
      <button className="button primary">Հրապարակել տարբերակը</button>
    </form>
  </>;
}
