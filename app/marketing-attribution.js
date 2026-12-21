"use client";

import { useEffect } from "react";
import { classifyHost } from "../lib/tenant/host";
import { utmValues } from "../lib/utm";

const storageKey="siteon-marketing-utm";
export function isMarketing() {
  return classifyHost(location.host,true)?.kind==="marketing" && !/^\/(admin|cabinet)(\/|$)/.test(location.pathname);
}

function remember() {
  const query=new URLSearchParams(location.search);
  const current=utmValues(query);
  try {
    if (Object.keys(current).length) sessionStorage.setItem(storageKey,JSON.stringify(current));
    return utmValues(Object.entries(JSON.parse(sessionStorage.getItem(storageKey)) || {}));
  } catch { return current; }
}

export function MarketingAttribution() {
  useEffect(()=>{
    if (!isMarketing()) return;
    const tracking=Object.entries(remember());
    if (!tracking.length) return;
    for (const link of document.querySelectorAll('a[href^="/start"]')) {
      const url=new URL(link.href);
      if (url.origin!==location.origin || url.pathname!=="/start") continue;
      for (const [key,value] of tracking) if (!url.searchParams.has(key)) url.searchParams.set(key,value);
      link.setAttribute("href",url.pathname+url.search+url.hash);
    }
  },[]);
  return null;
}
