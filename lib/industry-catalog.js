import { cache } from "react";
import { publicTenantRpc } from "./tenant/published";

export const readIndustryCatalog=cache(async()=>{
  return (await publicTenantRpc("industry_catalog",{},{
    next:{revalidate:60},
  }).catch(()=>null)) || {templates:[],other:null};
});

export function industryLabel(catalog,code) {
  return catalog.templates.find(template=>template.industry===code)?.name ||
    (code===catalog.other?.industry?catalog.other.name:code);
}

export function suggestedTemplate(catalog,code) {
  const industry=code===catalog.other?.industry?catalog.other.template:code;
  return catalog.templates.find(template=>template.industry===industry || template.name===code)?.id || "";
}
