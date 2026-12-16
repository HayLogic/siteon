import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { notificationDb } from "../../../lib/notifications/server";
import RouteShell from "../../route-shell";

export default async function Confirmation() {
  const ticket=(await cookies()).get("siteon_onboarding")?.value;
  const db=notificationDb();
  if (!ticket || !db) redirect("/start");
  const {data}=await db.rpc("onboarding_confirmation",{ticket});
  if (!data) redirect("/start/package");
  const methods=data.instructions || {};
  return <RouteShell title="Գրանցումը հաստատված է">
    <p>Ստուգեք էլ․ փոստը՝ կաբինետի հրավերն ընդունելու համար։ Մենեջերը կկապվի ձեզ հետ կայքի պատրաստման համար։</p>
    {data.status==="paid"?<p>Առաջին վճարումը հաստատված է։</p>:<section className="card start-form">
      <h2>Առաջին վճարում</h2><p>Վճարման ենթակա գումարը՝ {data.amount} ֏։</p>
      <p>Վճարման կոդը՝ <strong>{data.payment}</strong></p>
      {methods.idram && <a className="text-link" href={methods.idram}>Վճարել Idram-ով →</a>}
      {methods.telcell && <a className="text-link" href={methods.telcell}>Վճարել Telcell-ով →</a>}
      {methods.bank_transfer && <div><strong>Բանկային փոխանցում</strong><p style={{whiteSpace:"pre-wrap"}}>{methods.bank_transfer}</p></div>}
      <p>Օգտագործեք վճարման կոդը որպես հղում, որպեսզի թիմը կարողանա հաստատել վճարումը։</p>
    </section>}
  </RouteShell>;
}
