import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { notificationDb } from "../../../lib/notifications/server";
import PaymentInstructions from "../../payment-instructions";
import RouteShell from "../../route-shell";

export const metadata={title:"Գրանցումը հաստատված է",robots:{index:false,follow:false}};

export default async function Confirmation() {
  const ticket=(await cookies()).get("siteon_onboarding")?.value;
  const db=notificationDb();
  if (!ticket || !db) redirect("/start");
  const {data}=await db.rpc("onboarding_confirmation",{ticket});
  if (!data) redirect("/start");
  return <RouteShell title="Գրանցումը հաստատված է">
    <span hidden data-registration-completed={createHash("sha256").update(ticket).digest("hex")}/>
    <p>Ստուգեք էլ․ փոստը՝ կաբինետի հրավերն ընդունելու համար։ Մենեջերը կկապվի ձեզ հետ կայքի պատրաստման համար։</p>
    {data.status==="paid"?<p>Առաջին վճարումը հաստատված է։</p>:<section className="card start-form">
      <h2>Առաջին վճարում</h2><p>Վճարման ենթակա գումարը՝ {data.amount} ֏։</p>
      <PaymentInstructions methods={data.instructions} reference={data.reference}/>
    </section>}
  </RouteShell>;
}
