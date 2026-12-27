import assert from "node:assert/strict";
import test from "node:test";
import { languageAlternates,tenantPath } from "./pages.js";
import { localizedCatalog,tenantUi } from "./languages.js";
import { indexPages,pageSeo,siteSeoFile,structuredData } from "./seo.js";
import { shopPage } from "../shop/model.js";

const pages=["hy","ru","en"].flatMap(locale=>["","services","shop"].map(slug=>({locale,slug,title:"Example",blocks:[]})));
const site={name:"Example",subdomain:"example",industry:"shop",pages,languages:{ru:{}},
  publishedAt:"2026-01-01T00:00:00Z",shop:{products:[{name:"Սուրճ",slug:"coffee"}],categories:[]}};

test("alternates keep the same route and hide unpublished languages",()=>{
  const page=pages.find(p=>p.locale==="ru" && p.slug==="services");
  assert.deepEqual(languageAlternates(site,page),{hy:"/services",ru:"/ru/services"});
  const metadata=pageSeo(site,page);
  assert.deepEqual(metadata.alternates,{
    canonical:"https://example.siteon.am/ru/services",
    languages:{hy:"https://example.siteon.am/services",ru:"https://example.siteon.am/ru/services","x-default":"https://example.siteon.am/services"},
  });
  assert.equal(tenantPath({locale:"hy",slug:""}),"/");
  assert.equal(tenantPath({locale:"en",slug:""}),"/en");
  assert.equal(structuredData(site,page)["@graph"][0].inLanguage,"ru");
});

test("localized catalog routes and SEO files include only ready locales",()=>{
  assert.equal(shopPage(site,["shop","coffee"],"ru").locale,"ru");
  assert.deepEqual(indexPages(site).filter(p=>p.slug==="shop/coffee").map(p=>p.locale),["hy","ru"]);
  assert.match(siteSeoFile("sitemap.xml",site,true).body,/\/ru\/shop\/coffee/);
  assert.doesNotMatch(siteSeoFile("sitemap.xml",site,true).body,/\/en\//);
  assert.match(siteSeoFile("llms.txt",site,true).body,/# Example \(ru\)/);
  assert.doesNotMatch(siteSeoFile("llms.txt",site,true).body,/# Example \(en\)/);
});

test("translated shop labels keep the source identifiers needed by the cart",()=>{
  const catalog={products:[{slug:"coffee",name:"Սուրճ",sizes:["Փոքր"]}],categories:[]};
  const translated=localizedCatalog(catalog,{products:{coffee:{name:"Coffee",sizes:["Small"],price:0}}});
  assert.deepEqual(translated.products[0].sizes,["Փոքր"]);
  assert.deepEqual(translated.products[0].translatedSizes,["Small"]);
  assert.equal(translated.products[0].name,"Coffee");
  assert.equal(translated.products[0].price,undefined);
  assert.equal(tenantUi("ru").add,"В корзину");
});
