import { requireAdmin } from "../../../../../lib/admin";

export default async function Settings() {
  const {role}=await requireAdmin();
  return <>
    <h1>Կարգավորումներ</h1>
    <div className="admin-grid">
      <a className="card admin-settings-link" href="/admin/onboarding-settings">Պայմանագիր և վճարման եղանակներ</a>
      <a className="card admin-settings-link" href="/admin/settings/legal">Գաղտնիություն և կոնտակտներ</a>
      <a className="card admin-settings-link" href="/admin/settings/test-data">Փորձնական տվյալներ</a>
      {role==="superadmin" && <a className="card admin-settings-link" href="/admin/settings/tenant-privacy">Հաճախորդների գաղտնիության ձևանմուշ</a>}
      {role==="superadmin" && <a className="card admin-settings-link" href="/admin/settings/telegram">Telegram ծանուցումներ</a>}
    </div>
  </>;
}
