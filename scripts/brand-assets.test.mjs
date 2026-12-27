import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import sharp from "sharp";
import { brandedEmail } from "../lib/notifications/brand-email.js";

const root=new URL("../public/",import.meta.url);

test("app icon dimensions, manifest and sharing image match branding",async()=>{
  const manifest=JSON.parse(await readFile(new URL("brand/siteon.webmanifest",root)));
  assert.equal(manifest.name,"SiteOn");
  assert.equal(manifest.theme_color,"#6A3DE8");
  assert.equal(manifest.background_color,"#F3F0FF");
  for (const [name,size] of Object.entries({
    "favicon-16.png":16,"favicon-32.png":32,"apple-touch-icon.png":180,"siteon-icon-192.png":192,"siteon-icon-512.png":512,
  })) {
    const {width,height}=await sharp(await readFile(new URL("brand/"+name,root))).metadata();
    assert.deepEqual([width,height],[size,size]);
  }
  const image=sharp(await readFile(new URL("siteon-og.png",root)));
  const {width,height}=await image.metadata();
  assert.deepEqual([width,height],[1200,630]);
  const pixel=await image.extract({left:0,top:0,width:1,height:1}).removeAlpha().raw().toBuffer();
  assert.deepEqual([...pixel],[243,240,255]);
});

test("branded email retains existing HTML and provides an accessible raster fallback",()=>{
  assert.match(brandedEmail("A < B"),/A &lt; B/);
  const html=brandedEmail("fallback","<p>Invoice</p>");
  assert.match(html,/https:\/\/siteon\.am\/brand\/siteon-logo-light\.svg/);
  assert.match(html,/siteon-logo-light\.png" alt="siteon\.am"/);
  assert.match(html,/<p>Invoice<\/p>/);
});
