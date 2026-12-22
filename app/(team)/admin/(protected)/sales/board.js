"use client";
import { FieldMark } from "../../../../../lib/forms/labels";

import { useState, useTransition } from "react";
import { moveLead } from "./actions";

export default function Board({stages,leads}) {
  const [pending,startTransition] = useTransition();
  const [notice,setNotice] = useState("");
  const [target,setTarget] = useState(null);

  function relocate(lead,stage) {
    if (pending || !leads.some(item=>item.id===lead && item.stage_id!==stage)) return;
    setNotice("");
    startTransition(async()=>{
      const saved = await moveLead(lead,stage);
      setNotice(saved ? "Հայտը տեղափոխված է։" : "Չհաջողվեց տեղափոխել հայտը։");
    });
  }

  return <>
    {notice && <p role="status">{notice}</p>}
    <div className="sales-board" aria-busy={pending}>
      {stages.map(stage=><section key={stage.id} className={"sales-column"+(target===stage.id?" sales-target":"")}
        onDragOver={event=>{event.preventDefault();setTarget(stage.id);}}
        onDragLeave={event=>{if(!event.currentTarget.contains(event.relatedTarget)) setTarget(null);}}
        onDrop={event=>{event.preventDefault();setTarget(null);relocate(event.dataTransfer.getData("text/plain"),stage.id);}}>
        <h2>{stage.name}</h2>
        {leads.filter(lead=>lead.stage_id===stage.id).map(lead=><article className="card sales-lead" key={lead.id}
          draggable={!pending} onDragStart={event=>event.dataTransfer.setData("text/plain",lead.id)} onDragEnd={()=>setTarget(null)}>
          <h3>{lead.name}</h3>
          <p>{lead.phone}{lead.email && ` · ${lead.email}`}</p>
          <p>{lead.source==="form"?"Գրանցման ձև":"Ձեռքով"}{lead.utm?.utm_source && ` · ${lead.utm.utm_source}`}</p>
          {Object.keys(lead.utm ?? {}).length > 0 && <details><summary>Արշավի տվյալներ</summary>
            <dl className="admin-data">{Object.entries(lead.utm).map(([key,value])=><div key={key}><dt>{key}</dt><dd>{String(value)}</dd></div>)}</dl>
          </details>}
          {[["Փաթեթ","plan"],["Ոլորտ","industry"],["Instagram","instagram"],["Հասցե","address"]].map(([label,key])=>lead.intake?.[key] &&
            <p key={key}>{label} · {lead.intake[key]}</p>)}
          <label className="sales-move"><span className="field-caption">Փուլ<FieldMark/></span><select value={lead.stage_id} disabled={pending} onChange={event=>relocate(lead.id,event.target.value)}>
            {stages.map(option=><option key={option.id} value={option.id}>{option.name}</option>)}
          </select></label>
        </article>)}
      </section>)}
    </div>
  </>;
}
