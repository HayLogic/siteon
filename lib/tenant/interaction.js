"use client";
import { clearFormErrors,showFormErrors } from "../forms/feedback";
import { FormLegend,FieldMark,FieldHint } from "../forms/labels";

import { useEffect, useRef, useState } from "react";
import { exampleMessage } from "../examples";
import { Phone } from "lucide-react";
import { contactBrandPaths } from "./contact-icons";
import TurnstileWidget from "../turnstile-widget";

const endpoint = "/_tenant/events";
const utmKeys = ["utm_source","utm_medium","utm_campaign","utm_term","utm_content","utm_id"];
const messages = {
  sent:"Հայտն ուղարկված է։",
  invalid:"Ստուգեք ձևի տվյալները։",
  captcha:"Հաստատեք անվտանգության ստուգումը և կրկին փորձեք։",
  limited:"Չափազանց շատ հայտեր։ Փորձեք ավելի ուշ։",
  unavailable:"Հայտն ուղարկել չհաջողվեց։ Կրկին փորձեք։",
};

export function TenantPageView({slug,locale}) {
  const recorded=useRef(null);
  useEffect(()=>{
    const page=locale+"/"+slug;
    if (recorded.current===page) return;
    recorded.current=page;
    fetch(endpoint,{method:"POST",credentials:"omit",keepalive:true,
      headers:{"Content-Type":"application/json"},body:JSON.stringify({event:"view",slug,locale})}).catch(()=>{});
  },[slug,locale]);
  return null;
}

function ContactLink({link,preview,tracking}) {
  function track() {
    if (tracking && !preview && link.track) fetch(endpoint,{method:"POST",credentials:"omit",keepalive:true,
      headers:{"Content-Type":"application/json"},body:JSON.stringify({event:link.kind})}).catch(()=>{});
  }
  const path=contactBrandPaths[link.kind];
  const icon=link.kind==="call"?<Phone size={22} aria-hidden="true"/>:path?
    <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true" focusable="false"><path d={path}/></svg>:null;
  return <a href={preview?"#tenant-content":link.href} onClick={link.track?track:undefined}
    rel={!preview && !/^(?:tel|mailto):/.test(link.href)?"noopener noreferrer":undefined}
    className={icon?"tenant-contact-icon":undefined} aria-label={icon?link.label:undefined} title={icon?link.label:undefined}>
    {icon || link.label}
  </a>;
}

export function ContactLinks({links,preview,showPhone=false,iconsOnly=false,tracking=true,className=""}) {
  const visible=iconsOnly?links.filter(link=>link.kind):links;
  if (!visible.length) return null;
  return <div className={`tenant-contact-links ${className}`}>
    {visible.map(link=><span className="tenant-contact-item" key={link.kind || link.href}>
      <ContactLink link={link} preview={preview} tracking={tracking}/>
      {showPhone && link.phone && <span>{link.phone}</span>}
    </span>)}
  </div>;
}

export function BookingForm({siteKey,slug,locale,preview=false,example=false,exampleUrl}) {
  const [pending,setPending]=useState(false);
  const [status,setStatus]=useState("");
  const [attempt,setAttempt]=useState(0);

  async function submit(event) {
    event.preventDefault();
    const form=event.currentTarget;
    if (example) {setStatus("example");form.reset();return;}
    clearFormErrors(form);
    setStatus("");
    const values=new FormData(form);
    const query=new URLSearchParams(window.location.search);
    setPending(true);
    try {
      const response=await fetch(endpoint,{method:"POST",credentials:"omit",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({event:"lead",slug,locale,name:values.get("name"),phone:values.get("phone"),
          message:values.get("message"),consent:values.get("consent")==="yes",token:values.get("cf-turnstile-response"),
          utm:Object.fromEntries(utmKeys.map(key=>[key,query.get(key)]))})});
      const {message,errors}=await response.json();
      if (errors) showFormErrors(form,errors);
      else if (message==="captcha") showFormErrors(form,{verification:messages.captcha});
      else setStatus(Object.hasOwn(messages,message)?message:"unavailable");
      if (response.status===201) form.reset();
    } catch { setStatus("unavailable"); }
    finally {
      setAttempt(value=>value+1);
      setPending(false);
    }
  }

  return <form className="tenant-form" onSubmit={submit}><FormLegend/>
    <label><span className="field-caption">Անուն<FieldMark required/></span><input name="name" autoComplete="name" maxLength={120} required /></label>
    <label><span className="field-caption">Հեռախոս<FieldMark required/></span><input name="phone" type="tel" autoComplete="tel" maxLength={30} required /><FieldHint format="phone"/></label>
    <label><span className="field-caption">Հաղորդագրություն<FieldMark/></span><textarea name="message" maxLength={1000} rows={3}/></label>
    <label className="tenant-consent"><input type="checkbox" name="consent" value="yes" required/> Համաձայն եմ, որ այս հայտի վերաբերյալ կապվեք ինձ հետ։<FieldMark required/></label>
    <a href="/privacy" target="_blank" rel="noopener">Գաղտնիության ծանուցում</a>
    {siteKey && <TurnstileWidget siteKey={siteKey} action="siteon_tenant" resetKey={attempt} />}
    <small data-error-slot="verification" tabIndex={-1} className="field-error" role="alert"/>
    <button className="tenant-button" disabled={preview || (!siteKey && !example) || pending}>Ուղարկել հայտը</button>
    {!preview && !example && !siteKey && <p>Առցանց հայտերն այս պահին հասանելի չեն։</p>}
    {status && <p role="status">{status==="example"?<>{exampleMessage} <a href={exampleUrl}>Ստանալ նման կայք →</a></>:messages[status]}</p>}
  </form>;
}
