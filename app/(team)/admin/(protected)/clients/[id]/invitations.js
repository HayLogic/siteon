"use client";
import { useState,useTransition } from "react";
import { getInvitationLink } from "./invitation-actions";
import { date } from "../../../../../../lib/admin-format";

const labels={sent:"Ուղարկված",accepted:"Ընդունված",expired:"Ժամկետանց"};
function Invitation({client,invite}) {
  const [pending,start]=useTransition();
  const [result,setResult]=useState(null);
  function act(resend) {
    start(async()=>{
      const response=await getInvitationLink(client,invite.id,resend);
      if (response.url && !resend) {
        try {await navigator.clipboard.writeText(response.url); response.copied=true;} catch {}
      }
      setResult(response);
    });
  }
  return <li>
    <p>{invite.email} · {invite.role==="owner"?"Սեփականատեր":"Աշխատակից"} · {labels[invite.status]}</p>
    {invite.status!=="accepted" && <div className="admin-inline">
      <button className="button secondary" disabled={pending} onClick={()=>act(true)}>Ուղարկել կրկին</button>
      <button className="button secondary" disabled={pending || invite.status==="expired"} onClick={()=>act(false)}>Պատճենել հրավերի հղումը</button>
      <small>Ժամկետը՝ {date(invite.expires,true)}</small>
    </div>}
    {result?.copied && <p role="status">Հղումը պատճենված է։</p>}
    {result?.url && !result.copied && <label>Հրավերի հղումը<input type="text" value={result.url} readOnly onFocus={event=>event.target.select()}/></label>}
    {result?.error && <p role="alert">{result.error}</p>}
  </li>;
}
export default function Invitations({client,items}) {
  if (!items.length) return null;
  return <section className="card"><h2>Հրավերներ</h2>
    <ul className="admin-items">{items.map(invite=><Invitation key={invite.email} client={client} invite={invite}/>)}</ul>
  </section>;
}
