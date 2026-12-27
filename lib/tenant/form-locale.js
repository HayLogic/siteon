import { tenantUi } from "./languages";

export function TenantLegend({locale}) {
  return <p className="field-legend"><span className="field-required">*</span> — {tenantUi(locale).required}</p>;
}
export function TenantMark({locale,required}) {
  return required?<span className="field-required" aria-hidden="true"> *</span>:
    <span className="field-optional"> ({tenantUi(locale).optional})</span>;
}

export function localizedErrors(errors,locale) {
  if (!locale || locale==="hy") return errors;
  const ui=tenantUi(locale);
  return Object.fromEntries(Object.keys(errors).map(key=>[key,key==="verification"?ui.verify:ui.invalid]));
}

export function tenantValidity(form,locale) {
  if (!locale || locale==="hy") return {};
  const ui=tenantUi(locale);
  return Object.fromEntries(Array.from(form.elements).filter(input=>input.name && !input.validity?.valid)
    .map(input=>[input.name,input.validity?.valueMissing?ui.required:ui.invalid]));
}
