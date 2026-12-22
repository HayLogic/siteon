import { FormLegend,FieldMark } from "../../../../../../lib/forms/labels";
import { cookies } from "next/headers";
import { requireAdmin } from "../../../../../../lib/admin";
import { setTestData } from "./actions";

export default async function TestData() {
  await requireAdmin();
  const enabled=(await cookies()).get("siteon_admin_test")?.value==="1";
  return <>
    <a className="text-link" href="/admin/settings">← Կարգավորումներ</a>
    <h1>Փորձնական տվյալներ</h1>
    <form className="card admin-form" action={setTestData}><FormLegend/>
      <label className="admin-check"><input type="checkbox" name="include" value="yes" defaultChecked={enabled}/> Վահանակում ցուցադրել փորձնական տվյալները<FieldMark/></label>
      <button className="button primary">Պահպանել</button>
      <a className="text-link" href="/admin">Բացել վահանակը →</a>
    </form>
  </>;
}
