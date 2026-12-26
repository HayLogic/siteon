import assert from "node:assert/strict";
import test from "node:test";
import { contactLinks } from "./content.js";
import { tenantMap } from "./map.js";
import { contrast,themeColors } from "./theme.js";
import { defaults,paletteGroups } from "./palettes.js";

test("contact buttons retain their destinations and existing analytics events",()=>{
  const links=contactLinks({phone:"+374 10 000 000",whatsapp:true,viber:true,telegram:"siteon_am",
    instagram:"https://instagram.com/siteon_am",facebook:"https://facebook.com/siteon.am",tiktok:"https://tiktok.com/@siteon_am"});
  assert.deepEqual(links.map(({kind})=>kind),["call","whatsapp","viber","telegram","instagram","facebook","tiktok"]);
  assert.deepEqual(links.filter(link=>link.track).map(({href})=>href),[
    "tel:+37410000000","https://wa.me/37410000000","viber://chat?number=%2B37410000000","https://t.me/siteon_am",
  ]);
  assert.equal(links[0].label,"Զանգահարել +37410000000");
  assert.deepEqual(contactLinks({tiktok:"http://tiktok.com/example",facebook:"https://user@facebook.com/"}),[]);
});

test("maps hide without an address and use precise pins only when both coordinates are valid",()=>{
  assert.equal(tenantMap({latitude:"40",longitude:"44"}),null);
  assert.equal(tenantMap({address:"[Հասցե]"}),null);
  const address="Երևան, Հայաստան";
  const map=tenantMap({address,latitude:"40.18",longitude:"44.51"});
  assert.equal(map.embed,"https://www.google.com/maps?q=40.18%2C44.51&output=embed");
  assert.equal(new URL(map.directions).searchParams.get("destination"),"40.18,44.51");
  assert.equal(new URL(tenantMap({address,latitude:"91",longitude:"44.51"}).open).searchParams.get("query"),address);
  assert.equal(new URL(tenantMap({address,latitude:"40",longitude:""}).embed).searchParams.get("q"),address);
});

test("contact glyph and outline contrast passes AA for each template and all 24 palettes",()=>{
  const palettes=paletteGroups.flatMap(group=>Object.keys(group.palettes));
  assert.equal(palettes.length,24);
  for (const [industry,[paper,surface,primary]] of Object.entries(defaults)) {
    assert.ok(contrast(primary,paper)>=4.5);
    assert.ok(contrast(primary,surface)>=3);
    for (const palette of palettes) {
      const colors=themeColors(industry,{palette});
      assert.ok(contrast(colors.onPrimary,colors.primary)>=4.5,`${industry}/${palette} glyph`);
      assert.ok(contrast(colors.text,colors.paper)>=3,`${industry}/${palette} outline`);
      assert.ok(contrast(colors.text,colors.surface)>=3,`${industry}/${palette} outline on surface`);
    }
  }
});
