"use client";
import { FieldMark } from "../../../../lib/forms/labels";

import { useState,useTransition } from "react";
import { cabinetLeadHref } from "./links";
import { moveLead } from "./actions";

export default function Board({workspace,stages,leads}) {
  const [pending,start]=useTransition();
  const [message,setMessage]=useState("");
  function move(id,stage) {
    if (pending || !leads.some(l=>l.id===id && l.stage_id!==stage)) return;
    setMessage("");
    start(async()=>{if (!await moveLead(workspace,id,stage)) setMessage("Չհաջողվեց տեղափոխել հայտը։");});
  }
  return <>
    {message && <p role="alert">{message}</p>}
    <div className="cabinet-board">
      {stages.map((stage,index)=><section className="card" key={stage.id}
        onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();move(e.dataTransfer.getData("text/plain"),stage.id);}}>
        <h2>{stage.name}</h2>
        {leads.filter(l=>l.stage_id===stage.id || (!l.stage_id && index===0)).map(l=><article key={l.id} className="cabinet-lead"
          draggable={!pending} onDragStart={e=>e.dataTransfer.setData("text/plain",l.id)}>
          <a href={cabinetLeadHref(workspace,l.id)}>{l.name}</a><p>{l.phone}</p>
          <label><span className="field-caption">Փուլ<FieldMark/></span><select disabled={pending} value={l.stage_id||stage.id} onChange={e=>move(l.id,e.target.value)}>
            {stages.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        </article>)}
      </section>)}
    </div>
  </>;
}
