import SiteOnLogo from "../../siteon-logo";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { notificationDb } from "../../../lib/notifications/server";

export const metadata={title:"Գրանցումը հաստատված է",robots:{index:false,follow:false}};

export default async function Confirmation() {
  const ticket=(await cookies()).get("siteon_onboarding")?.value;
  const db=notificationDb();
  if (!ticket || !db) redirect("/start");
  const {data}=await db.rpc("onboarding_confirmation",{ticket});
  if (!data) redirect("/start");
  const whatsapp=URL.parse(process.env.NEXT_PUBLIC_WHATSAPP_URL || "");
  if (whatsapp?.protocol==="https:") whatsapp.searchParams.set("text","Բարև, ես "+data.name+" եմ։ Կաբինետի մուտքի նամակը դեռ չեմ ստացել։");
  return <main className="section wrap route">
    <header className="siteon-route-header"><SiteOnLogo href="/"/></header>
    <span hidden data-registration-completed={createHash("sha256").update(ticket).digest("hex")}/>
    <h1>Գրանցումը հաստատված է։</h1>
    <p>Ստուգեք ձեր էլ. փոստը՝ կաբինետ մուտք գործելու համար։</p>
    <p>Եթե նամակը 10 րոպեում չի եկել, ստուգեք «Սպամ» թղթապանակը կամ գրեք մեզ</p>
    {whatsapp?.protocol==="https:" && <a className="button secondary" href={whatsapp.href}>WhatsApp</a>}
  </main>;
}
