import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { notificationDb } from "../../../lib/notifications/server";
import RouteShell from "../../route-shell";
import { finishOnboarding } from "../actions";

export default async function Package({searchParams}) {
  const ticket=(await cookies()).get("siteon_onboarding")?.value;
  const db=notificationDb();
  if (!ticket || !db) redirect("/start");
  const {data}=await db.rpc("onboarding_options",{ticket});
  if (!data) redirect("/start");
  if (data.completed) redirect("/start/confirmation");
  const {error}=await searchParams;
  return <RouteShell title="Ընտրեք փաթեթը">
    {error && <p role="alert">Չհաջողվեց ավարտել գրանցումը։ Թարմացրեք էջը և կրկին փորձեք։</p>}
    {data.contract && data.ready && data.plans?.length ? <form className="card start-form" action={finishOnboarding}>
      <label>Փաթեթ<select name="plan" defaultValue={data.plans.find(p=>p.name===data.suggested)?.id || data.plans[0].id}>
        {data.plans.map(p=><option key={p.id} value={p.id}>{p.name} · {p.price} ֏ / ամիս</option>)}
      </select></label>
      <input type="hidden" name="version" value={data.contract.version}/>
      <a className="text-link" href={"/paymanner?v="+encodeURIComponent(data.contract.version)} target="_blank" rel="noopener">Կարդալ պայմանագիրը →</a>
      <label className="start-consent"><input type="checkbox" name="accepted" value="yes" required/> Կարդացել և ընդունում եմ պայմանագիրը։</label>
      <button className="button primary">Հաստատել գրանցումը</button>
    </form>:<p>Պայմանագիրը կամ վճարման եղանակները դեռ հասանելի չեն։</p>}
  </RouteShell>;
}
