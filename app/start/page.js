import { readIndustryCatalog } from "../../lib/industry-catalog";
import { FormLegend,FieldMark,FieldHint } from "../../lib/forms/labels";
import { ActionForm } from "../../lib/forms/feedback";
import { randomUUID } from "node:crypto";
import { unstable_cache } from "next/cache";
import StartVerification from "./verification";
import RouteShell from "../route-shell";
import c from "../copy.json";
import { notificationDb } from "../../lib/notifications/server";
import { utmValues } from "../../lib/utm";
import { submitStart } from "./actions";
import { marketingMetadata } from "../marketing-seo";

export const metadata=marketingMetadata("/start","Գրանցում","Գրանցվեք և պատվիրեք ձեր բիզնեսի կայքը siteon.am-ում։");

const resultMessages = {
  invalid:"Ստուգեք ձևի տվյալները և կրկին փորձեք։",
  captcha:"Չհաջողվեց ստուգել հայտը։ Կրկին փորձեք։",
  limited:"Չափազանց շատ հայտեր։ Փորձեք ավելի ուշ։",
  unavailable:"Գրանցումը ժամանակավորապես հասանելի չէ։",
};

const getOffer=unstable_cache(async()=>{
  const db=notificationDb();
  const {data}=db?await db.rpc("start_offer"):{};
  return data || null;
},["marketing-start-offer"],{revalidate:60,tags:["start-offer"]});

export default async function StartPage({ searchParams }) {
  const params = await searchParams;
  const contact = process.env.NEXT_PUBLIC_WHATSAPP_URL;
  const title = params.contact === "whatsapp" ? c.cta["Secondary button"] : c.cta["Primary button"];
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const [offer,catalog]=await Promise.all([getOffer(),readIndustryCatalog()]);
  const enabled=Boolean(catalog.templates.length && offer?.ready && offer.version && offer.privacy_version && siteKey && process.env.TURNSTILE_SECRET_KEY &&
    process.env.SITEON_INTAKE_HOST);
  const result = Object.hasOwn(resultMessages,params.result) ? params.result : null;

  return <RouteShell title={title}>
    <section className="card offer-summary">
      <h2>{c.offer.title}</h2>
      <p>{c.offer.setup}</p>
      <p><strong>{offer ? Number(offer.price).toLocaleString("en-US")+" ֏ / ամիս" : c.offer.price}</strong> · {c.offer.subline}</p>
      <p>{c.offer.paymentTiming}</p>
    </section>
    {result && <p role="alert">{resultMessages[result]}</p>}
    {enabled && <ActionForm id="start-registration" className="card start-form" action={submitStart}><FormLegend/>
      <input type="hidden" name="request_id" value={randomUUID()}/>
      <input type="hidden" name="version" value={offer.version}/>
      <input type="hidden" name="privacy_version" value={offer.privacy_version}/>
      {Object.entries(utmValues(Object.entries(params))).map(([key,value])=>
        <input key={key} type="hidden" name={key} value={value}/>)}
      <label><span className="field-caption">Բիզնեսի անուն<FieldMark required/></span><input name="name" maxLength={120} required autoComplete="organization"/></label>
      <label><span className="field-caption">Ոլորտ<FieldMark required/></span><select name="industry" required defaultValue={typeof params.industry==="string"?params.industry:""}><option value="">Ընտրել</option>
        {catalog.templates.map(({industry,name})=><option key={industry} value={industry}>{name}</option>)}
        {catalog.other && <option value={catalog.other.industry}>{catalog.other.name}</option>}
      </select></label>
      <label><span className="field-caption">Հեռախոս<FieldMark required/></span><input name="phone" type="tel" maxLength={30} required autoComplete="tel"/><FieldHint format="phone"/></label>
      <label><span className="field-caption">Էլ․ փոստ<FieldMark required/></span><input name="email" type="email" maxLength={254} autoComplete="email" required/><FieldHint format="email"/></label>
      <label><span className="field-caption">Instagram<FieldMark/></span><input name="instagram" maxLength={180}/></label>
      <label><span className="field-caption">Հասցե<FieldMark required/></span><input name="address" maxLength={250} required autoComplete="street-address"/></label>
      <div className="start-consent"><input id="start-consent" type="checkbox" name="consent" value="yes" required/>
        <label htmlFor="start-consent">Կարդացել եմ գաղտնիության քաղաքականությունը և համաձայն եմ, որ siteon.am-ը կապվի ինձ հետ այս հայտի վերաբերյալ։<FieldMark required/></label>
        <a className="text-link" target="_blank" rel="noopener" href={"/privacy?v="+encodeURIComponent(offer.privacy_version)}>Գաղտնիության քաղաքականություն</a>
      </div>
      <div className="start-consent"><input id="start-terms" type="checkbox" name="accepted" value="yes" required/>
        <label htmlFor="start-terms">Կարդացել և ընդունում եմ պայմանագիրը։<FieldMark required/></label>
        <a className="text-link" target="_blank" rel="noopener" href={"/terms?v="+encodeURIComponent(offer.version)}>Պայմանագիր</a>
      </div>
      <StartVerification siteKey={siteKey}/>
      <small data-error-slot="verification" tabIndex={-1} className="field-error" role="alert"/>
      <button className="button primary">Հաստատել գրանցումը</button>
    </ActionForm>}
    {!enabled && !result && <p>Գրանցումը դեռ հասանելի չէ։ {!offer?.privacy_version && <a href="/privacy">Տեքստը վերանայվում է</a>}</p>}
    {contact && <a className="button secondary" href={contact}>{c.cta["Secondary button"]}</a>}
  </RouteShell>;
}
