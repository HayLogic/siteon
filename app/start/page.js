import Script from "next/script";
import RouteShell from "../route-shell";
import c from "../copy.json";
import { supabaseConfig } from "../../lib/supabase/config";
import { submitStart } from "./actions";

const resultMessages = {
  sent:"Հայտն ուղարկված է։ Մեր թիմը կկապվի ձեզ հետ։",
  invalid:"Ստուգեք ձևի տվյալները և կրկին փորձեք։",
  captcha:"Չհաջողվեց ստուգել հայտը։ Կրկին փորձեք։",
  limited:"Չափազանց շատ հայտեր։ Փորձեք ավելի ուշ։",
  unavailable:"Գրանցումը ժամանակավորապես հասանելի չէ։",
};

const industries = ["Գեղեցկության սրահ","Ատամնաբուժական կլինիկա","Ռեստորան և սրճարան","Ավտոսերվիս","Կրթական կենտրոն","Այլ"];

export default async function StartPage({ searchParams }) {
  const params = await searchParams;
  const plan = c.packages.find(({ name }) => name === params.plan);
  const contact = process.env.NEXT_PUBLIC_WHATSAPP_URL;
  const title = params.contact === "whatsapp" ? c.cta["Secondary button"] : c.cta["Primary button"];
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const enabled = Boolean(supabaseConfig() && siteKey && process.env.TURNSTILE_SECRET_KEY &&
    process.env.SITEON_INTAKE_HOST && process.env.SUPABASE_SERVICE_ROLE_KEY);
  const result = Object.hasOwn(resultMessages,params.result) ? params.result : null;

  return <RouteShell title={title}>
    {plan && <p><strong>{plan.name}</strong> · {plan.price}</p>}
    {result && <p role={result==="sent"?"status":"alert"}>{resultMessages[result]}</p>}
    {enabled && result!=="sent" && <form className="card start-form" action={submitStart}>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="afterInteractive" />
      <input type="hidden" name="plan" value={plan?.name || ""}/>
      {["utm_source","utm_medium","utm_campaign","utm_term","utm_content","utm_id"].map(key=>typeof params[key]==="string" &&
        <input key={key} type="hidden" name={key} value={params[key].slice(0,160)} />)}
      <label>Բիզնեսի անուն<input name="name" maxLength={120} required autoComplete="organization"/></label>
      <label>Ոլորտ<select name="industry"><option value="">Ընտրել</option>{industries.map(industry=><option key={industry}>{industry}</option>)}</select></label>
      <label>Հեռախոս<input name="phone" type="tel" maxLength={30} required autoComplete="tel"/></label>
      <label>Էլ․ փոստ<input name="email" type="email" maxLength={254} autoComplete="email"/></label>
      <label>Instagram<input name="instagram" maxLength={180}/></label>
      <label>Հասցե<input name="address" maxLength={250} autoComplete="street-address"/></label>
      <label className="start-consent"><input type="checkbox" name="consent" value="yes" required/> Համաձայն եմ, որ siteon.am-ը կապվի ինձ հետ այս հայտի վերաբերյալ։</label>
      <div className="cf-turnstile" data-sitekey={siteKey} data-action="siteon_start" data-size="flexible"/>
      <button className="button primary">Ուղարկել հայտը</button>
    </form>}
    {!enabled && !result && <p>Գրանցումը դեռ հասանելի չէ։</p>}
    {contact && <a className="button secondary" href={contact}>{c.cta["Secondary button"]}</a>}
  </RouteShell>;
}
