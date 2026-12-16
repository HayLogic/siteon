import { requireAdmin } from "../../../../../lib/admin";
import { records } from "../../../../../lib/admin-format";
import { saveOnboardingSettings } from "./actions";

export default async function Settings({searchParams}) {
  const {db}=await requireAdmin();
  const {status}=await searchParams;
  const [payment,contract]=(await Promise.all([db.rpc("onboarding_payment_settings"),db.rpc("onboarding_contract")])).map(records);
  return <>
    <h1>Գրանցման կարգավորումներ</h1>
    {status==="saved" && <p role="status">Կարգավորումները պահպանված են։</p>}
    {status==="error" && <p role="alert">Չհաջողվեց պահպանել։ Ստուգեք հղումները և պայմանագրի տարբերակը։</p>}
    <section className="card"><h2>Պայմանագիր և վճարման եղանակներ</h2>
      <p>Հրապարակված տարբերակը՝ {contract?.version || "—"}։</p>
      <form className="admin-form" action={saveOnboardingSettings}>
        <label>Պայմանագրի նոր տարբերակ<input name="version" placeholder="v1" maxLength={40}/></label>
        <label>Պայմանագրի հաստատված տեքստ<textarea name="body" maxLength={24000} rows={7}/></label>
        <label>Idram վճարման HTTPS հղում<input name="idram" type="url" maxLength={1000} defaultValue={payment?.idram||""}/></label>
        <label>Telcell վճարման HTTPS հղում<input name="telcell" type="url" maxLength={1000} defaultValue={payment?.telcell||""}/></label>
        <label>Բանկային փոխանցման տվյալներ<textarea name="bank" maxLength={2000} defaultValue={payment?.bank_transfer||""}/></label>
        <button className="button primary">Պահպանել</button>
      </form>
    </section>
  </>;
}
