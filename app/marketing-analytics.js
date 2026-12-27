"use client";
import { usePathname } from "next/navigation";
import { useEffect,useState } from "react";
import { tenantUi } from "../lib/tenant/languages";
import { isMarketing } from "./marketing-attribution";

const consentKey="siteon-analytics-consent";

function read(key) {
  try {return localStorage.getItem(key);} catch {return null;}
}
function write(key,value) {
  try {localStorage.setItem(key,value);} catch { /* Consent remains in component state. */ }
}
function load(src) {
  const script=document.createElement("script");
  script.async=true;
  script.src=src;
  document.head.append(script);
}
function initAnalytics(ga,meta) {
  if (window.siteonAnalyticsReady) return;
  window.siteonAnalyticsReady=true;
  if (ga) {
    window.dataLayer ||= [];
    window.gtag ||= function(){window.dataLayer.push(arguments);};
    window.gtag("js",new Date());
    window.gtag("config",ga);
    load("https://www.googletagmanager.com/gtag/js?id="+encodeURIComponent(ga));
  }
  if (meta) {
    const fbq=window.fbq=window.fbq || function(){
      if (fbq.callMethod) fbq.callMethod.apply(fbq,arguments);
      else fbq.queue.push(arguments);
    };
    window._fbq ||= fbq;
    fbq.push=fbq;
    fbq.loaded=true;
    fbq.version="2.0";
    fbq.queue ||= [];
    fbq("init",meta);
    fbq("track","PageView");
    load("https://connect.facebook.net/en_US/fbevents.js");
  }
}

export default function MarketingAnalytics({ga,meta,locale}) {
  const pathname=usePathname();
  const [consent,setConsent]=useState(null);
  useEffect(()=>{
    setConsent(isMarketing()?read(consentKey) || "ask":null);
  },[pathname]);
  useEffect(()=>{
    if (consent!=="accepted" || !isMarketing()) return;
    initAnalytics(ga,meta);
    const conversion=document.querySelector("[data-registration-completed]")?.dataset.registrationCompleted;
    const key=conversion && ("siteon-registration-event:"+conversion);
    if (!key || read(key) || window.siteonRegistrationTracked===conversion) return;
    window.siteonRegistrationTracked=conversion;
    write(key,"1");
    if (ga) window.gtag("event","registration_completed");
    if (meta) window.fbq("trackCustom","registration_completed");
  },[consent,ga,meta,pathname]);

  function choose(value) {
    write(consentKey,value);
    setConsent(value);
  }
  if (consent!=="ask") return null;
  const ui=tenantUi(locale);
  return <aside className="cookie-banner" aria-label={ui.cookies}>
    <p>{ui.cookieText} <a href="/privacy">{ui.privacy}</a></p>
    <div><button type="button" className="button secondary" onClick={()=>choose("declined")}>{ui.decline}</button>
      <button type="button" className="button primary" onClick={()=>choose("accepted")}>{ui.accept}</button></div>
  </aside>;
}
