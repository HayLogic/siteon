"use client";
import { useActionState,useEffect,useState } from "react";
import { resetPassword } from "./actions";

export default function Reset() {
  const [token,setToken]=useState("");
  const [state,action,pending]=useActionState(resetPassword,null);
  useEffect(()=>{
    const hash=new URLSearchParams(window.location.hash.slice(1));
    if(hash.get("type")==="recovery") setToken(hash.get("token_hash")||"");
    if(window.location.hash) window.history.replaceState(null,"",window.location.pathname);
  },[]);
  return <main className="cabinet-login"><section className="card"><h1>Գաղտնաբառի վերականգնում</h1>
    <form className="cabinet-form" action={action}>
      <input type="hidden" name="token" value={token}/>
      {token?<label>Նոր գաղտնաբառ<input type="password" minLength={12} maxLength={1024} autoComplete="new-password" name="password" required/></label>:
        <label>Էլ․ փոստ<input name="email" type="email" maxLength={254} required/></label>}
      <button className="button primary" disabled={pending}>{token?"Պահպանել գաղտնաբառը":"Ուղարկել հղումը"}</button>
    </form>
    {state?.sent && <p role="status">Եթե հաշիվը գրանցված է, կստանաք վերականգնման հղում։</p>}
    {state?.error && <p role="alert">Չհաջողվեց վերականգնել գաղտնաբառը։ Նոր հղում խնդրեք։</p>}
  </section></main>;
}
