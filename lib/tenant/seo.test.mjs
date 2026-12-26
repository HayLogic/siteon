import assert from "node:assert/strict";
import test from "node:test";
import { tenantFaq } from "./guide.js";
import { pageSeo,siteSeoFile,structuredData } from "./seo.js";

const block=(type,content)=>({id:type,type,enabled:true,content});
const home={slug:"",title:"Գլխավոր",blocks:[block("quick_answer",{text:"Սրահ Երևանում։ Ամրագրեք հեռախոսով։"})]};
const items=[{question:"  Ինչպե՞ս ամրագրել։ ",answer:" Զանգահարեք մեզ։ "},{question:"Ե՞րբ։",answer:"[Լրացրեք ժամերը]"}];
const faq=block("faq",{items});
const services={slug:"services",title:"Ծառայություններ",blocks:[faq,block("services",{items:[{name:"Խորհրդատվություն",price:"5,000"}]})]};
const contact={slug:"contact",title:"Կապ",blocks:[block("contacts",{address:"Երևան, Փորձնական փողոց",phone:"+374 10 000 000",
  latitude:"40.18",longitude:"44.51",instagram:"https://instagram.com/sample",priceRange:"5,000 ֏ – 8,000 ֏",hours:"Երկ՝ 10:00–20:00"})]};
const site={subdomain:"demo",name:"Սրահ",industry:"beauty",pages:[home,services,contact,{slug:"",locale:"ru",title:"Салон",blocks:[]}],
  publishedAt:"2026-01-01T00:00:00Z"};
const findType=(site,page,type)=>structuredData(site,page)["@graph"].find(node=>[].concat(node["@type"]).includes(type));

test("FAQPage appears exactly where its visible source appears, using the same text",()=>{
  for (const page of [home,services]) {
    const visible=tenantFaq(site,page).content.items;
    assert.deepEqual(visible,[{question:"Ինչպե՞ս ամրագրել։",answer:"Զանգահարեք մեզ։"}]);
    assert.deepEqual(findType(site,page,"FAQPage").mainEntity,visible.map(item=>({
      "@type":"Question",name:item.question,acceptedAnswer:{"@type":"Answer",text:item.answer},
    })));
  }
  assert.equal(findType(site,contact,"FAQPage"),undefined);
  const shop={...site,industry:"shop",pages:[home,{...services,slug:"shop"},contact]};
  assert.ok(findType(shop,shop.pages[1],"FAQPage"));
  assert.equal(findType(shop,{...shop.pages[1],slug:"shop/cart"},"FAQPage"),undefined);
});

test("LocalBusiness uses verified map, contact and locality fields without empty properties",()=>{
  const node=findType(site,home,"LocalBusiness");
  assert.deepEqual(node.geo,{"@type":"GeoCoordinates",latitude:40.18,longitude:44.51});
  assert.equal(node.currenciesAccepted,"AMD");
  assert.equal(node.areaServed,"Երևան");
  assert.deepEqual(node.sameAs,["https://instagram.com/sample"]);
  assert.match(node.hasMap,/maps\/search/);
  assert.equal(node.contactPoint.telephone,"+37410000000");
  assert.deepEqual(node.contactPoint.availableLanguage,["hy","ru"]);
  assert.equal(node.priceRange,"5,000 ֏ – 8,000 ֏");
  assert.equal(pageSeo(site,home).description,"Սրահ Երևանում։ Ամրագրեք հեռախոսով։");
  const bare=findType({...site,pages:[home]},home,"LocalBusiness");
  for (const key of ["address","telephone","sameAs","geo","hasMap","priceRange","contactPoint","areaServed"])
    assert.ok(!Object.hasOwn(bare,key),key);
});

test("GEO documents omit test sites and include commerce, real answers and lastmod",()=>{
  const text=siteSeoFile("llms.txt",site,true).body;
  assert.match(text,/Զանգահարեք մեզ։/);
  assert.match(text,/https:\/\/demo.siteon.am\/services\) — 5,000 ֏/);
  assert.doesNotMatch(text,/Լրացրեք/);
  assert.equal(siteSeoFile("llms.txt",{...site,test:true},true),null);
  assert.equal(siteSeoFile("llms.txt",site,false),null);
  const product={slug:"coffee",name:"Սուրճ",price:1500,status:"available",photos:[]};
  const shop={...site,industry:"shop",shop:{updatedAt:"2026-02-03T12:00:00Z",
    products:[product],categories:[{slug:"beans",name:"Հատիկ"}]}};
  const sitemap=siteSeoFile("sitemap.xml",shop,true).body;
  for (const path of ["shop/coffee","shop/category/beans"])
    assert.ok(sitemap.includes(`/${path}</loc><lastmod>2026-02-03T12:00:00.000Z`));
  assert.match(siteSeoFile("llms.txt",shop,true).body,/shop\/coffee\) — 1500 ֏/);
  const productNode=findType(shop,{slug:"shop/coffee",title:"Սուրճ",product},"Product");
  assert.equal(productNode.offers.priceCurrency,"AMD");
  assert.ok(!Object.hasOwn(productNode,"description"));
});
