"use client";
import { useEffect,useState } from "react";
import TurnstileWidget from "../../lib/turnstile-widget";

export default function StartVerification({siteKey}) {
  const [active,setActive]=useState(false);
  useEffect(()=>{
    const form=document.getElementById("start-registration");
    if (!form) return;
    const enable=()=>setActive(true);
    if (form.contains(document.activeElement)) enable();
    form.addEventListener("focusin",enable,{once:true});
    form.addEventListener("pointerdown",enable,{once:true});
    return ()=>{
      form.removeEventListener("focusin",enable);
      form.removeEventListener("pointerdown",enable);
    };
  },[]);
  return <div className="start-verification">
    {active?<TurnstileWidget siteKey={siteKey} action="siteon_start"/>:<p>Անվտանգության ստուգումը կբացվի ձևը լրացնելիս։</p>}
  </div>;
}
