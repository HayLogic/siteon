"use client";

import { useActionState,useState } from "react";
import { saveOnboardingSettings } from "./actions";

const fields=[
  {name:"version",label:"Պայմանագրի նոր տարբերակ",placeholder:"օր.՝ 2027-01",maxLength:40},
  {name:"body",label:"Պայմանագրի հաստատված տեքստ",rows:7,maxLength:24000},
  {name:"idram",label:"Idram · HTTPS հղում կամ հաշվի համար",maxLength:1000},
  {name:"telcell",label:"Telcell · HTTPS հղում կամ հաշվի համար",maxLength:1000},
  {name:"bank",label:"Բանկային փոխանցման տվյալներ",rows:3,maxLength:2000},
];

export default function SettingsForm({payment}) {
  const [state,submit,pending]=useActionState(saveOnboardingSettings,{});
  const [values,setValues]=useState({
    version:"",body:"",idram:payment?.idram||"",telcell:payment?.telcell||"",bank:payment?.bank_transfer||"",
  });
  return <form className="admin-form" action={submit}>
    {fields.map(({name,label,rows,...options})=>{
      const Element=rows?"textarea":"input";
      const error=state.errors?.[name];
      return <div key={name}>
        <label>{label}<Element {...options} rows={rows} name={name} value={values[name]}
          onChange={e=>setValues({...values,[name]:e.target.value})}
          aria-invalid={!!error} aria-describedby={error?name+"-error":undefined}/></label>
        {error && <p className="admin-field-error" id={name+"-error"} role="alert">{error}</p>}
      </div>;
    })}
    {state.message && <p role="alert">{state.message}</p>}
    <button className="button primary" disabled={pending}>Պահպանել</button>
  </form>;
}
