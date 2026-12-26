"use client";

import { useRef,useState } from "react";
import { date } from "../../../../../../lib/admin-format";
import { ActionForm } from "../../../../../../lib/forms/feedback";
import { FieldMark,FormLegend } from "../../../../../../lib/forms/labels";
import { confirmHandover } from "../actions";

function anchorDate(value,months) {
  const [year,month,day]=value.split("-").map(Number);
  const lastDay=new Date(Date.UTC(year,month+months,0)).getUTCDate();
  return new Date(Date.UTC(year,month-1+months,Math.min(lastDay,day)));
}

export default function HandoverForm({client}) {
  const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Yerevan"}).format(new Date());
  const earliest=new Date(Date.parse(today)-30*86400000).toISOString().slice(0,10);
  const [value,setValue]=useState(today);
  const [confirming,setConfirming]=useState(false);
  const dialog=useRef(null);
  const input=useRef(null);

  return <ActionForm className="admin-form" action={confirmHandover.bind(null,client)} onResult={()=>dialog.current?.close()}>
    <FormLegend/>
    <label>
      <span className="field-caption">Հանձնման ամսաթիվ<FieldMark required/></span>
      <input ref={input} name="handover_date" type="date" min={earliest} max={today} required
        value={value} onChange={event=>setValue(event.target.value)}/>
    </label>
    <button type="button" className="button primary" onClick={()=>{
      if (input.current.reportValidity()) {
        dialog.current.showModal();
        setConfirming(true);
      }
    }}>Նշել որպես հանձնված (սկսել բիլինգը)</button>
    <dialog ref={dialog} aria-labelledby="handover-title" className="card" onClose={()=>setConfirming(false)}>
      <h3 id="handover-title">Հաստատե՞լ կայքի հանձնումը</h3>
      {value && <dl className="admin-data">
        <div><dt>Վճարման օրը</dt><dd>Ամսի {Number(value.slice(-2))}-ը</dd></div>
        <div><dt>Առաջին հաշվի ամսաթիվը</dt><dd>{date(anchorDate(value,1))}</dd></div>
        <div><dt>Պայմանագրի ավարտը</dt><dd>{date(anchorDate(value,12))}</dd></div>
      </dl>}
      <div className="admin-inline">
        <button type="button" className="button secondary" onClick={()=>dialog.current.close()}>Հետ</button>
        <button type="submit" name="confirm" value="yes" className="button primary" disabled={!confirming}>Հաստատել</button>
      </div>
    </dialog>
  </ActionForm>;
}
