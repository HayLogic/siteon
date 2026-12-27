import { blocksOf,clean,itemsOf } from "./content.js";
import { tenantPage } from "./pages.js";

export function verifiedText(value) {
  const text=clean(value);
  return text && !/\[[^\[\]\r\n]+\]|Օրինակային տեքստ/.test(text)?text:"";
}

export function tenantFaq(site,page,preview=false) {
  const catalog=site.industry==="shop"?"shop":"services";
  if (page.slug!=="" && page.slug!==catalog) return null;
  const own=blocksOf(page,"faq")[0];
  const shared=blocksOf(tenantPage(site,page,catalog),"faq")[0];
  const block=own || shared;
  if (!block) return null;
  const content=block.content;
  const read=preview?clean:verifiedText;
  const items=itemsOf(content).map(item=>({question:read(item?.question),answer:read(item?.answer)}))
    .filter(item=>item.question && item.answer).slice(0,8);
  return items.length?{...block,content:{...content,items}}:null;
}

export function quickAnswer(page) {
  return verifiedText(blocksOf(page,"quick_answer")[0]?.content.text);
}
