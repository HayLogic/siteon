import SiteOnLogo from "../../../siteon-logo";
import { FormLegend,FieldMark,FieldHint } from "../../../../lib/forms/labels";
import { ActionForm } from "../../../../lib/forms/feedback";
import { redirect } from "next/navigation";
import { teamSession } from "../../../../lib/admin";
import { supabaseConfig } from "../../../../lib/supabase/config";
import { signIn } from "../actions";

export default async function Login({ searchParams }) {
  const session = await teamSession();
  if (session) redirect(session.verified ? "/admin" : "/admin/verify");
  const { error } = await searchParams;
  const configured = Boolean(supabaseConfig());

  return <main className="admin-auth">
    <div className="card">
      <SiteOnLogo href="/admin" className="admin-brand"/>
      <h1>Թիմի մուտք</h1>
      {!configured && <p role="status">Մուտքի ծառայությունը դեռ կարգավորված չէ։</p>}
      {error && <p role="alert">Չհաջողվեց մուտք գործել։ Ստուգեք տվյալները և կրկին փորձեք։</p>}
      <ActionForm className="admin-form" action={signIn}><FormLegend/>
        <label><span className="field-caption">Էլ․ փոստ<FieldMark required/></span><input name="email" type="email" autoComplete="username" maxLength={254} required /><FieldHint format="email"/></label>
        <label><span className="field-caption">Գաղտնաբառ<FieldMark required/></span><input name="password" type="password" autoComplete="current-password" maxLength={1024} required /></label>
        <button className="button primary" disabled={!configured}>Մուտք գործել</button>
      </ActionForm>
    </div>
  </main>;
}
