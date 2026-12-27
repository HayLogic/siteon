import SiteOnLogo from "../../siteon-logo";
import { FormLegend,FieldMark,FieldHint } from "../../../lib/forms/labels";
import { ActionForm } from "../../../lib/forms/feedback";
import { redirect } from "next/navigation";
import { cabinetSession } from "../../../lib/cabinet";
import { reportPath } from "../../../lib/monthly-reports";
import { phoneOtp, signIn } from "../actions";

export default async function Login({searchParams}) {
  const {error,otp,report}=await searchParams;
  if (await cabinetSession()) redirect(reportPath(report));
  const sms=process.env.SITEON_CABINET_SMS_OTP==="1";
  return <main className="cabinet-login"><section className="card">
    <SiteOnLogo href="/" className="cabinet-brand"/>
    <h1>Հաճախորդի մուտք</h1>
    {error && <p role="alert">Մուտքը չհաջողվեց։ Ստուգեք տվյալները և կրկին փորձեք։</p>}
    <ActionForm className="cabinet-form" action={signIn}><FormLegend/>
      {reportPath(report)!=="/cabinet" && <input type="hidden" name="report" value={report}/>}
      <label><span className="field-caption">Էլ․ փոստ<FieldMark required/></span><input name="email" type="email" autoComplete="username" required maxLength={254}/><FieldHint format="email"/></label>
      <label><span className="field-caption">Գաղտնաբառ<FieldMark required/></span><input type="password" name="password" autoComplete="current-password" required maxLength={1024}/></label>
      <button className="button primary">Մուտք գործել</button>
    </ActionForm>
    <a className="text-link" href="/cabinet/reset">Մոռացե՞լ եք գաղտնաբառը</a>
    {sms && <ActionForm className="cabinet-form" action={phoneOtp}><FormLegend/>
      <label><span className="field-caption">Հեռախոս<FieldMark required/></span><input name="phone" type="tel" autoComplete="tel" placeholder="+374…" required/><FieldHint format="phone"/></label>
      {otp && <label><span className="field-caption">SMS կոդ<FieldMark required/></span><input name="token" inputMode="numeric" autoComplete="one-time-code" required maxLength={6}/><FieldHint format="token"/></label>}
      <button className="button secondary" name="mode" value={otp?"verify":"request"}>{otp?"Հաստատել կոդը":"Ստանալ SMS կոդ"}</button>
    </ActionForm>}
  </section></main>;
}
