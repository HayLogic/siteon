import { ActionForm } from "../../../../../lib/forms/feedback";
import { FieldMark,FormLegend } from "../../../../../lib/forms/labels";
import { updateLanguageRate } from "./language-actions";
import { requireAdmin } from "../../../../../lib/admin";

export default async function Settings() {
  const {role,db}=await requireAdmin();
  const rate=role==="superadmin"?(await db.rpc("language_addon_rate")).data:null;
  return <>
    <h1>Կարգավորումներ</h1>
    {rate!=null && <section className="card"><h2>Լրացուցիչ լեզվի ամսական գին</h2>
      <ActionForm action={updateLanguageRate} className="admin-form"><FormLegend/>
        <label>Գին նոր լեզուների համար (֏)<FieldMark required/><input name="price" type="number" min={0} max={1000000} defaultValue={rate} required/></label>
        <button className="button primary">Պահպանել</button>
      </ActionForm>
    </section>}
    <div className="admin-grid">
      <a className="card admin-settings-link" href="/admin/onboarding-settings">Պայմանագիր և վճարման եղանակներ</a>
      <a className="card admin-settings-link" href="/admin/settings/legal">Գաղտնիություն և կոնտակտներ</a>
      <a className="card admin-settings-link" href="/admin/settings/test-data">Փորձնական տվյալներ</a>
      {role==="superadmin" && <a className="card admin-settings-link" href="/admin/settings/tenant-privacy">Հաճախորդների գաղտնիության ձևանմուշ</a>}
      {role==="superadmin" && <a className="card admin-settings-link" href="/admin/settings/telegram">Telegram ծանուցումներ</a>}
    </div>
  </>;
}
