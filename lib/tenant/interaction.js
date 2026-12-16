"use client";

import { useState } from "react";
import Script from "next/script";

const endpoint = "/_tenant/events";
const utmKeys = ["utm_source","utm_medium","utm_campaign","utm_term","utm_content","utm_id"];
const messages = {
  sent:"Հայտն ուղարկված է։",
  invalid:"Ստուգեք ձևի տվյալները։",
  captcha:"Հաստատեք անվտանգության ստուգումը և կրկին փորձեք։",
  limited:"Չափազանց շատ հայտեր։ Փորձեք ավելի ուշ։",
  unavailable:"Հայտն ուղարկել չհաջողվեց։ Կրկին փորձեք։",
};

export function ContactLink({link,preview}) {
  function track() {
    if (!preview && link.kind) fetch(endpoint,{method:"POST",credentials:"omit",keepalive:true,
      headers:{"Content-Type":"application/json"},body:JSON.stringify({event:link.kind})}).catch(()=>{});
  }
  return <a href={preview?"#tenant-content":link.href} onClick={track}>{link.label}</a>;
}

export function BookingForm({siteKey,slug,locale,preview=false}) {
  const [pending,setPending]=useState(false);
  const [status,setStatus]=useState("");
  const [challenge,setChallenge]=useState(0);

  function renderChallenge() {
    const container=document.getElementById("tenant-turnstile-"+challenge);
    if (container && window.turnstile && !container.dataset.rendered) {
      window.turnstile.render(container,{sitekey:siteKey,action:"siteon_tenant",size:"flexible"});
      container.dataset.rendered="true";
    }
  }

  async function submit(event) {
    event.preventDefault();
    const form=event.currentTarget;
    const values=new FormData(form);
    const query=new URLSearchParams(window.location.search);
    setPending(true);
    try {
      const response=await fetch(endpoint,{method:"POST",credentials:"omit",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({event:"lead",slug,locale,name:values.get("name"),phone:values.get("phone"),
          message:values.get("message"),consent:values.get("consent")==="yes",token:values.get("cf-turnstile-response"),
          utm:Object.fromEntries(utmKeys.map(key=>[key,query.get(key)]))})});
      const {message}=await response.json();
      setStatus(Object.hasOwn(messages,message)?message:"unavailable");
      if (response.status===201) form.reset();
    } catch { setStatus("unavailable"); }
    finally {
      setChallenge(value=>value+1);
      setPending(false);
    }
  }

  return <form className="tenant-form" onSubmit={submit}>
    <label>Անուն<input name="name" autoComplete="name" maxLength={120} required /></label>
    <label>Հեռախոս<input name="phone" type="tel" autoComplete="tel" maxLength={30} required /></label>
    <label>Հաղորդագրություն<textarea name="message" maxLength={1000} rows={3}/></label>
    <label className="tenant-consent"><input type="checkbox" name="consent" value="yes" required/> Համաձայն եմ, որ այս հայտի վերաբերյալ կապվեք ինձ հետ։</label>
    {siteKey && <><Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="lazyOnload" onReady={renderChallenge}/>
      <div key={challenge} id={"tenant-turnstile-"+challenge} ref={element=>{if (element && window.turnstile) renderChallenge();}}/></>}
    <button className="tenant-button" disabled={preview || !siteKey || pending}>Ուղարկել հայտը</button>
    {!preview && !siteKey && <p>Առցանց հայտերն այս պահին հասանելի չեն։</p>}
    {status && <p role="status">{messages[status]}</p>}
  </form>;
}
