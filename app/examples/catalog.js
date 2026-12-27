import { notFound,permanentRedirect } from "next/navigation";
import { examples,exampleStart } from "../../lib/examples";
import copy from "../copy.json";

const legacyCodes=["beauty","clinic","restaurant","auto","education"];

export function readExamples() {
  return examples.map(({id,industry,label,slug})=>({id,industry,name:label,href:"/examples/"+id,
    live:"https://"+slug+".siteon.am",start:exampleStart(industry),
    image:"/example-assets/"+slug+"/desktop.webp",description:copy.exampleDescriptions[id]}));
}

export function findExample(id) {
  const code=legacyCodes[Number(id)-1];
  if (/^[1-5]$/.test(id)) permanentRedirect(code==="auto"?"/examples":"/examples/"+code);
  if (id==="dental") permanentRedirect("/examples/clinic");
  if (id==="auto") permanentRedirect("/examples");
  const example=readExamples().find(entry=>entry.id===id);
  if (!example) notFound();
  return example;
}
