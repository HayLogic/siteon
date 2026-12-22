import { versionPattern,versionValid } from "../../../../../../lib/forms/fields";
import { FormLegend,FieldMark,FieldHint } from "../../../../../../lib/forms/labels";
import { ActionForm } from "../../../../../../lib/forms/feedback";
import { notFound,redirect } from "next/navigation";
import { requireAdmin } from "../../../../../../lib/admin";
import { defaultPrivacy } from "../../../../../../lib/tenant/privacy";

async function publish(form) {
  "use server";
  const {db,role}=await requireAdmin();
  if (role!=="superadmin") notFound();
  const version=String(form.get("version") ?? "").trim();
  const body=String(form.get("body") ?? "").trim();
  const errors={};
  if (!versionValid(version)) errors.version="Մուտքագրեք մինչև 40 նիշանոց վավեր տարբերակ։";
  if (!body || body.length>24000 || !body.includes("{business}")) errors.body="Մուտքագրեք մինչև 24 000 նիշ և պահեք {business} դաշտը։";
  if (Object.keys(errors).length) return {errors};
  const {error}=await db.rpc("publish_tenant_privacy",{version,body});
  if (error?.code==="23505") return {errors:{version:"Այս տարբերակն արդեն գոյություն ունի։"}};
  if (error) return {message:"Չհաջողվեց հրապարակել ձևանմուշը։"};
  redirect("/admin/settings/tenant-privacy?status=saved");
}

export default async function TemplateSettings({searchParams}) {
  const {db,role}=await requireAdmin();
  if (role!=="superadmin") notFound();
  const [{data:template},{status}]=await Promise.all([db.rpc("tenant_privacy_template"),searchParams]);
  return <>
    <h1>Հաճախորդների գաղտնիության ձևանմուշ</h1>
    {status==="saved" && <p role="status">Տարբերակը հրապարակված է։</p>}
    {status==="invalid" && <p role="alert">Ստուգեք տեքստը և նշեք նոր տարբերակ։</p>}
    <ActionForm className="card admin-form" action={publish}><FormLegend/>
      <p>Ընթացիկ տարբերակ՝ {template?.version || "Սկզբնական ձևանմուշ"}։ Պահեք {"{business}"} դաշտը՝ բիզնեսի անունը տեղադրելու համար։</p>
      <label><span className="field-caption">Նոր տարբերակ<FieldMark required/></span><input name="version" pattern={versionPattern} required maxLength={40}/><FieldHint format="version"/></label>
      <label><span className="field-caption">Հրապարակվող տեքստ<FieldMark required/></span><textarea name="body" required rows={15} maxLength={24000} defaultValue={template?.body || defaultPrivacy}/></label>
      <button className="button primary">Հրապարակել տարբերակը</button>
    </ActionForm>
  </>;
}
