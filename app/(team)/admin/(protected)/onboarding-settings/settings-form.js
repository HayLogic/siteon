"use client";

import { useActionState,useEffect,useRef,useState } from "react";
import { FieldHint,FieldMark,FormLegend } from "../../../../../lib/forms/labels";
import { versionPattern } from "../../../../../lib/forms/fields";
import { focusError } from "../../../../../lib/forms/feedback";
import copy from "../../../../copy.json";
import { saveOnboardingSettings } from "./actions";

const fields=[
  {name:"version",label:"Պայմանագրի նոր տարբերակ",placeholder:"օր.՝ 2027-01",maxLength:40},
  {name:"body",label:"Պայմանագրի հաստատված տեքստ",rows:7,maxLength:24000},
  {name:"idram",label:"Idram",maxLength:1000},
  {name:"telcell",label:"Telcell",maxLength:1000},
  {name:"bank_name",label:"Բանկի անվանում",maxLength:120,group:"Բանկային հաշիվ"},
  {name:"bank_account",label:"Հաշվեհամար",maxLength:60},
  {name:"bank_recipient",label:"Ստացողի անուն",maxLength:120},
  {name:"card_number",label:"Քարտի համար",maxLength:25,inputMode:"numeric",group:"Քարտային փոխանցում"},
  {name:"cardholder",label:"Քարտապանի անուն",maxLength:120},
  {name:"bank",label:"Նախկին բանկային հրահանգներ",rows:3,maxLength:2000,legacy:true},
];

export default function SettingsForm({payment}) {
  const [state,submit,pending]=useActionState(saveOnboardingSettings,{});
  const [values,setValues]=useState({
    ...Object.fromEntries(fields.map(({name})=>[name,payment?.[name]||""])),
    bank:payment?.bank_transfer||"",
  });
  const form=useRef(null);
  useEffect(()=>{if (state.errors) focusError(form.current?.querySelector('[aria-invalid="true"]'));},[state]);
  const bankRequired=["bank_name","bank_account","bank_recipient"].some(key=>values[key].trim());
  const cardRequired=["card_number","cardholder"].some(key=>values[key].trim());
  return <form ref={form} className="admin-form" action={submit}><FormLegend/>
    <p>Լրացրեք առնվազն մեկ եղանակ՝ բանկային հաշիվ կամ քարտային փոխանցում։ Խմբի որևէ դաշտ լրացնելիս լրացրեք նաև նույն խմբի մյուս դաշտերը։</p>
    {fields.filter(({legacy})=>!legacy || payment?.bank_transfer).map(({name,label,rows,group,legacy,...options})=>{
      const Element=rows?"textarea":"input";
      const error=state.errors?.[name];
      const required=name==="version"?Boolean(values.body.trim()):name==="body"?Boolean(values.version.trim()):
        ["bank_name","bank_account","bank_recipient"].includes(name)?bankRequired:
        ["card_number","cardholder"].includes(name)?cardRequired:false;
      return <div key={name}>
        {group && <h2>{group}</h2>}
        <label><span className="field-caption">{label}<FieldMark required={required}/></span><Element {...options} rows={rows} name={name} value={values[name]} required={required} pattern={name==="version"?versionPattern:undefined}
          onChange={e=>setValues({...values,[name]:e.target.value})}
          aria-invalid={!!error} aria-describedby={error?name+"-error":undefined}/><FieldHint format={name}/></label>
        {name==="body" && <button type="button" className="button secondary"
          disabled={values.body.includes(copy.offer.languageContractClause)}
          onClick={()=>setValues({...values,body:[values.body.trim(),copy.offer.languageContractClause].filter(Boolean).join("\n\n")})}>
          Ավելացնել լեզվի հավելվածի պայմանը
        </button>}
        {error && <p className="admin-field-error" id={name+"-error"} role="alert">{error}</p>}
      </div>;
    })}
    {state.message && <p role="alert">{state.message}</p>}
    <button className="button primary" disabled={pending}>Պահպանել</button>
  </form>;
}
