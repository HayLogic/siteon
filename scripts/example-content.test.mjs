import assert from "node:assert/strict";
import test from "node:test";
import { examplePayload } from "./example-content.mjs";
import { examples,exampleStart } from "../lib/examples.js";

test("examples are ordered, complete and contain no invented social proof",()=>{
  const sites=examplePayload();
  assert.deepEqual(sites.map(site=>site.slug),examples.map(site=>site.slug));
  assert.equal(new Set(sites.map(site=>site.name)).size,6);
  assert.equal(new Set(sites.map(site=>site.theme.design.palette)).size,6);
  for (const site of sites) {
    const shop=site.industry==="shop";
    assert.deepEqual(site.pages.map(page=>page.slug),["",shop?"shop":"services","about","contact"]);
    for (const page of site.pages) assert.ok(page.blocks.every(block=>block.type!=="testimonials"));
    const contact=site.pages[3].blocks.find(block=>block.type==="contacts").content;
    assert.equal(contact.phone.replace(/ /g,""),"+37477198238");
    assert.match(contact.address,/ցուցադրական/);
    for (const page of [site.pages[0],site.pages[1]]) {
      const faq=page.blocks.find(block=>block.type==="faq").content.items;
      assert.ok(faq.length>=4 && faq.length<=8);
      assert.ok(faq.every(item=>item.question && item.answer && !item.answer.includes("[")));
    }
    assert.match(site.logoPath,new RegExp("^example-assets/"+site.slug+"/logo\\.webp$"));
  }
  const shop=sites.find(site=>site.industry==="shop");
  assert.ok(shop.products.length>=12 && shop.products.length<=16);
  assert.ok(shop.products.every(item=>shop.categories.some(category=>category.slug===item.category)));
});

test("example banner attributes the selected signup industry",()=>{
  const url=new URL(exampleStart("tourism",true));
  assert.equal(url.origin,"https://siteon.am");
  assert.deepEqual(Object.fromEntries(url.searchParams),{industry:"tourism",utm_source:"example",utm_campaign:"tourism"});
});
