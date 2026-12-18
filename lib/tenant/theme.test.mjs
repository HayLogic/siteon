import assert from "node:assert/strict";
import test from "node:test";
import { contrast,palettes,themeColors,themeStyle } from "./theme.js";

function assertAA(c) {
  for (const [foreground,background] of [[c.text,c.paper],[c.text,c.surface],[c.onPrimary,c.primary],[c.bandText,c.band]]) {
    assert.ok(contrast(foreground,background)>=4.5,`${foreground} / ${background}`);
  }
}

test("curated and custom palettes pass AA with each available tone",()=>{
  const tones=[undefined,"warm","cool","dark"];
  for(const palette of Object.keys(palettes)) for(const tone of tones) assertAA(themeColors("beauty",{palette,tone}));
  const steps=["00","55","aa","ff"];
  for(const r of steps) for(const g of steps) for(const b of steps) {
    for(const tone of tones) assertAA(themeColors("beauty",{palette:"custom",brand:"#"+r+g+b,tone}));
  }
  assert.equal(themeColors("beauty",{palette:"custom",brand:"#ffffff"}).adjusted,true);
});

test("unchanged sites retain their CSS defaults and invalid values cannot enter CSS",()=>{
  assert.equal(themeStyle("beauty",null),undefined);
  assert.equal(themeStyle("beauty",{palette:"custom",brand:"red; color:transparent"}),undefined);
});
