"use client";

import { useState } from "react";
import { FormLegend,FieldMark,FieldHint } from "../../../../../../lib/forms/labels";
import { ActionForm } from "../../../../../../lib/forms/feedback";
import { createSite } from "../../sites/actions";

export default function CreateSiteForm({client,name,templates,template,hasSite}) {
  const [needsConfirmation,setNeedsConfirmation]=useState(false);
  return (
    <ActionForm className="admin-form" action={createSite.bind(null,client)} onResult={result=>result?.needsConfirmation && setNeedsConfirmation(true)}><FormLegend/>
      <label><span className="field-caption">Կայքի անուն<FieldMark required/></span><input name="name" defaultValue={name} required maxLength={120} /></label>
      <label><span className="field-caption">Ենթադոմեն<FieldMark required/></span><input name="subdomain" required maxLength={63} pattern="[a-z0-9]([a-z0-9\-]{0,61}[a-z0-9])?" placeholder="example" /><FieldHint format="subdomain"/></label>
      <label><span className="field-caption">Շաբլոն<FieldMark required/></span><select name="template" required defaultValue={template}><option value="">Ընտրել</option>{templates.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
      {(hasSite || needsConfirmation) && <label>
        <span className="field-caption">Այս հաճախորդն արդեն ունի կայք<FieldMark required/></span>
        <span><input type="checkbox" name="confirmed" value="yes" required/> Հաստատում եմ ևս մեկ կայքի ստեղծումը</span>
      </label>}
      <button className="button primary">Ստեղծել կայք</button>
    </ActionForm>
  );
}
