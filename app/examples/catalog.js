import { notFound,permanentRedirect } from "next/navigation";
import { readIndustryCatalog } from "../../lib/industry-catalog";
import copy from "../copy.json";

// Keep old numbered links working. The catalog controls which examples are available.
const legacyCodes=["beauty","dental","restaurant","auto","education"];
const samples={
  beauty:["Վարսահարդարում","Մատնահարդարում","Դիմահարդարում"],
  dental:["Խորհրդատվություն","Ատամների մաքրում","Ատամների վերականգնում"],
  restaurant:["Նախուտեստներ","Հիմնական ուտեստներ","Աղանդեր"],
  auto:["Ախտորոշում","Յուղի փոխում","Արգելակների սպասարկում"],
  education:["Լեզուներ","Մաթեմատիկա","Ծրագրավորում"],
  shop:["Ապրանքացանկ","Զամբյուղ","Պատվերի հայտ"],
};

export async function readExamples() {
  const {templates}=await readIndustryCatalog();
  return templates.map(({industry,name})=>({
    industry,name,href:"/examples/"+encodeURIComponent(industry),
    description:copy.exampleDescriptions[industry] || "Բիզնեսի կայքի ձևանմուշ · "+name,
    sections:samples[industry] || ["Գլխավոր","Մեր մասին","Կապ"],
  }));
}

export async function findExample(id) {
  const legacy=/^[1-5]$/.test(id)?legacyCodes[Number(id)-1]:null;
  if (legacy) permanentRedirect("/examples/"+legacy);
  const example=(await readExamples()).find(entry=>entry.industry===id);
  if (!example) notFound();
  return example;
}
