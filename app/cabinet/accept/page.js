"use client";
import { FormLegend,FieldMark } from "../../../lib/forms/labels";

import { useEffect,useState } from "react";
import { ActionForm } from "../../../lib/forms/feedback";
import { acceptInvite } from "./actions";

export default function Accept() {
  const [link,setLink]=useState(null);
  useEffect(()=>{
    const url=new URL(window.location.href);
    const hash=new URLSearchParams(url.hash.slice(1));
    const invite=url.searchParams.get("invite");
    if (invite) setLink({invite,access:hash.get("access_token")||"",refresh:hash.get("refresh_token")||"",hash:hash.get("token_hash")||"",type:hash.get("type")||"",newUser:hash.get("type")==="invite"});
    if(url.hash) window.history.replaceState(null,"",url.pathname+url.search);
  },[]);
  return <main className="cabinet-login"><section className="card">
    <h1>Ընդունել հրավերը</h1>
    {link?<ActionForm className="cabinet-form" action={acceptInvite}><FormLegend/>
      <input type="hidden" name="invite" value={link.invite}/>
      <input type="hidden" name="hash" value={link.hash}/><input type="hidden" name="type" value={link.type}/>
      <input type="hidden" name="access" value={link.access}/><input type="hidden" name="refresh" value={link.refresh}/>
      {link.newUser && <label><span className="field-caption">Նոր գաղտնաբառ<FieldMark required/></span><input name="password" type="password" required minLength={12} maxLength={1024} autoComplete="new-password"/></label>}
      <button className="button primary">Ընդունել հրավերը</button>
    </ActionForm>:<p>Բացեք հրավերի հղումը էլ․ նամակից։</p>}
  </section></main>;
}
