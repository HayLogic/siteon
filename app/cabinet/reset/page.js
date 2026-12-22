"use client";
import { FormLegend,FieldMark,FieldHint } from "../../../lib/forms/labels";
import { useEffect,useState } from "react";
import { ActionForm } from "../../../lib/forms/feedback";
import { resetPassword } from "./actions";

export default function Reset() {
  const [token,setToken]=useState("");
  const [sent,setSent]=useState(false);
  useEffect(()=>{
    const hash=new URLSearchParams(window.location.hash.slice(1));
    if(hash.get("type")==="recovery") setToken(hash.get("token_hash")||"");
    if(window.location.hash) window.history.replaceState(null,"",window.location.pathname);
  },[]);
  return <main className="cabinet-login"><section className="card"><h1>Գաղտնաբառի վերականգնում</h1>
    <ActionForm className="cabinet-form" action={resetPassword} onResult={result=>setSent(Boolean(result?.sent))}><FormLegend/>
      <input type="hidden" name="token" value={token}/>
      {token?<label><span className="field-caption">Նոր գաղտնաբառ<FieldMark required/></span><input type="password" minLength={12} maxLength={1024} autoComplete="new-password" name="password" required/></label>:
        <label><span className="field-caption">Էլ․ փոստ<FieldMark required/></span><input name="email" type="email" maxLength={254} required/><FieldHint format="email"/></label>}
      <button className="button primary">{token?"Պահպանել գաղտնաբառը":"Ուղարկել հղումը"}</button>
    </ActionForm>
    {sent && <p role="status">Եթե հաշիվը գրանցված է, կստանաք վերականգնման հղում։</p>}
  </section></main>;
}
