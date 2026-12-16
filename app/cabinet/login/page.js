import { redirect } from "next/navigation";
import { cabinetSession } from "../../../lib/cabinet";
import { reportPath } from "../../../lib/monthly-reports";
import { phoneOtp, signIn } from "../actions";

export default async function Login({searchParams}) {
  const {error,otp,report}=await searchParams;
  if (await cabinetSession()) redirect(reportPath(report));
  const sms=process.env.SITEON_CABINET_SMS_OTP==="1";
  return <main className="cabinet-login"><section className="card">
    <a className="cabinet-brand" href="/">siteon<span>.am</span></a>
    <h1>Հաճախորդի մուտք</h1>
    {error && <p role="alert">Մուտքը չհաջողվեց։ Ստուգեք տվյալները և կրկին փորձեք։</p>}
    <form className="cabinet-form" action={signIn}>
      {reportPath(report)!=="/cabinet" && <input type="hidden" name="report" value={report}/>}
      <label>Էլ․ փոստ<input name="email" type="email" autoComplete="username" required maxLength={254}/></label>
      <label>Գաղտնաբառ<input type="password" name="password" autoComplete="current-password" required maxLength={1024}/></label>
      <button className="button primary">Մուտք գործել</button>
    </form>
    <a className="text-link" href="/cabinet/reset">Մոռացե՞լ եք գաղտնաբառը</a>
    {sms && <form className="cabinet-form" action={phoneOtp}>
      <label>Հեռախոս<input name="phone" type="tel" autoComplete="tel" placeholder="+374…" required/></label>
      {otp && <label>SMS կոդ<input name="token" inputMode="numeric" autoComplete="one-time-code" required maxLength={6}/></label>}
      <button className="button secondary" name="mode" value={otp?"verify":"request"}>{otp?"Հաստատել կոդը":"Ստանալ SMS կոդ"}</button>
    </form>}
  </section></main>;
}
