"use client";
import { useEffect,useState } from "react";
import dynamic from "next/dynamic";

const TurnstileWidget=dynamic(()=>import("../../lib/turnstile-widget"),{ssr:false});

export default function StartVerification({siteKey}) {
  const [active,setActive]=useState(false);
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    const form=document.getElementById("start-registration");
    if (!form) return;
    const reset=()=>setAttempt(value=>value+1);
    form.addEventListener("siteon-form-error",reset);
    const enable=()=>setActive(true);
    if (form.contains(document.activeElement)) enable();
    form.addEventListener("focusin",enable,{once:true});
    form.addEventListener("pointerdown",enable,{once:true});
    return ()=>{
      form.removeEventListener("siteon-form-error",reset);
      form.removeEventListener("focusin",enable);
      form.removeEventListener("pointerdown",enable);
    };
  },[]);
  return <div className="start-verification">
    {active?<TurnstileWidget siteKey={siteKey} action="siteon_start" resetKey={attempt}/>:<p>Անվտանգության ստուգումը կբացվի ձևը լրացնելիս։</p>}
  </div>;
}
