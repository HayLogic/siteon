import { redirect } from "next/navigation";
import { teamSession } from "../../../../lib/admin";
import { signOut } from "../actions";
import FactorForm from "./factor-form";

export default async function Verify() {
  const session = await teamSession();
  if (!session) redirect("/admin/login");
  if (session.verified) redirect("/admin");
  const { data, error } = await session.db.auth.mfa.listFactors();

  return <main className="admin-auth"><div className="card">
    <h1>Երկքայլ հաստատում</h1>
    {error ? <p role="alert">Չհաջողվեց ստուգել հաստատման տվյալները։ Թարմացրեք էջը։</p> :
      <FactorForm existingFactor={data.totp[0]?.id} />}
    <form action={signOut}><button className="button secondary">Դուրս գալ</button></form>
  </div></main>;
}
