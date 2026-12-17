import { requireAdmin } from "../../../../../lib/admin";
import { records } from "../../../../../lib/admin-format";
import SettingsForm from "./settings-form";

export default async function Settings({searchParams}) {
  const {db}=await requireAdmin();
  const {status}=await searchParams;
  const [payment,contract]=(await Promise.all([db.rpc("onboarding_payment_settings"),db.rpc("onboarding_contract")])).map(records);
  return <>
    <a className="text-link" href="/admin/settings">← Կարգավորումներ</a>
    <h1>Պայմանագիր և վճարման եղանակներ</h1>
    {status==="saved" && <p role="status">Կարգավորումները պահպանված են։</p>}
    <section className="card">
      <p>Հրապարակված տարբերակը՝ {contract?.version || "—"}։</p>
      <SettingsForm key={contract?.version} payment={payment}/>
    </section>
  </>;
}
