"use client";

import { useActionState,useEffect,useState } from "react";
import { acceptInvite } from "./actions";

export default function Accept() {
  const [tokens,setTokens]=useState(null);
  const [state,action,pending]=useActionState((_, form)=>acceptInvite(form),null);
  useEffect(()=>{
    const snapshot=new URLSearchParams(window.location.hash.slice(1));
    if (snapshot.get("type")==="invite" && snapshot.has("access_token") && snapshot.has("refresh_token")) {
      setTokens({access:snapshot.get("access_token"),refresh:snapshot.get("refresh_token")});
      window.history.replaceState(null,"",window.location.pathname);
    }
  },[]);
  return <main className="cabinet-login"><section className="card">
    <h1>Ընդունել հրավերը</h1>
    {tokens?<form className="cabinet-form" action={action}>
      <input type="hidden" name="access" value={tokens.access}/><input type="hidden" name="refresh" value={tokens.refresh}/>
      <label>Նոր գաղտնաբառ<input name="password" type="password" required minLength={12} maxLength={1024} autoComplete="new-password"/></label>
      {state?.error && <p role="alert">Չհաջողվեց ակտիվացնել հաշիվը։</p>}
      <button className="button primary" disabled={pending}>Ակտիվացնել</button>
    </form>:<p>Բացեք հրավերի հղումը էլ․ նամակից։</p>}
  </section></main>;
}
