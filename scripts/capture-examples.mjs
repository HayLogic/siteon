import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import sharp from "sharp";

const exampleHosts=["example-tour","example-clinic","example-beauty","example-shop","example-education","example-restaurant"];
const port=process.env.EXAMPLE_PREVIEW_PORT || "3000";
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
try {
  for (const host of exampleHosts) {
    const origin=`http://${host}.localhost:${port}`;
    for (const [device,width,height] of [["desktop",1200,750],["mobile",360,780]]) {
      const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
      const response=await page.goto(origin,{waitUntil:"domcontentloaded"});
      assert.equal(response.status(),200);
      assert.equal(response.headers()["x-robots-tag"],"noindex, nofollow");
      await page.evaluate(async()=>{
        await document.fonts.ready;
        const hero=document.querySelector(".tenant-hero img");
        if (hero) await hero.decode();
      });
      assert.equal(await page.locator(".tenant-example-banner").count(),1);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.ok(await page.locator("details").filter({has:page.locator("summary")}).count()>=5);
      const schema=JSON.parse(await page.locator('script[type="application/ld+json"]').first().textContent());
      assert.ok(!schema["@graph"].some(node=>[].concat(node["@type"]).includes("LocalBusiness")));
      const directory="public/example-assets/"+host;
      await mkdir(directory,{recursive:true});
      await sharp(await page.screenshot({animations:"disabled"})).webp({quality:84}).toFile(`${directory}/${device}.webp`);
      await page.close();
    }
    const page=await browser.newPage();
    const requests=[];
    page.on("request",request=>{if (request.url().includes("/_tenant/events")) requests.push(request.url());});
    for (const slug of ["/about",host==="example-shop"?"/shop":"/services","/contact"]) {
      assert.equal((await page.goto(origin+slug,{waitUntil:"domcontentloaded"})).status(),200);
      assert.equal(await page.getByRole("heading",{level:1}).count(),1);
    }
    const form=page.locator(".tenant-form");
    await form.locator('[name="name"]').fill("Փորձարկում");
    await form.locator('[name="phone"]').fill("+37477198238");
    await form.locator('[name="consent"]').check();
    await form.getByRole("button",{name:"Ուղարկել հայտը"}).click();
    await form.getByRole("status").getByText("Սա օրինակ կայք է։ Ձեր կայքում հայտերը կգան Telegram-ով և CRM-ում։").waitFor();
    if (host==="example-shop") {
      await page.goto(origin+"/shop/bowl",{waitUntil:"domcontentloaded"});
      await page.locator('.shop-options input[name="color"]').first().check();
      await page.locator(".shop-buy").getByRole("button",{name:"Ավելացնել զամբյուղ"}).click();
      await page.locator(".shop-toast a").click();
      const checkout=page.locator(".shop-cart form");
      await checkout.locator('[name="name"]').fill("Փորձարկում");
      await checkout.locator('[name="phone"]').fill("+37477198238");
      await checkout.locator('[name="address"]').fill("Երևան");
      await checkout.locator('[name="consent"]').check();
      await checkout.getByRole("button",{name:"Ուղարկել պատվերը"}).click();
      await checkout.getByRole("status").getByText("Սա օրինակ կայք է։ Ձեր կայքում հայտերը կգան Telegram-ով և CRM-ում։").waitFor();
    }
    assert.deepEqual(requests,[]);
    for (const file of ["/sitemap.xml","/llms.txt"]) assert.equal(await page.evaluate(async path=>(await fetch(path)).status,file),404);
    const bypass=await page.evaluate(async()=>fetch("/_tenant/events",{method:"POST",
      headers:{"Content-Type":"application/json"},body:JSON.stringify({event:"lead"})}).then(response=>response.json()));
    assert.deepEqual(bypass,{message:"example"});
    console.log(host+": desktop, mobile, routes and demo-only submission verified");
    await page.close();
  }
} finally {await browser.close();}
