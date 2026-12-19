import { defaults,palettes } from "./palettes.js";
export { palettes } from "./palettes.js";

export const isBrandColor=value=>typeof value==="string" && /^#[0-9a-f]{6}$/i.test(value);
export const themeTones=["warm","cool","dark"];
export const themeFonts=["elegant","modern"];

export function parseThemeDesign(value) {
  if (!value || typeof value!=="object" || Array.isArray(value)) return null;
  const {palette,brand,tone,font}=value;
  if (!["default","custom"].includes(palette) && !Object.hasOwn(palettes,palette)) return null;
  if (palette==="custom" && !isBrandColor(brand)) return null;
  if (tone!=null && !themeTones.includes(tone) || font!=null && !themeFonts.includes(font)) return null;
  return {palette,...(palette==="custom" && {brand:brand.toLowerCase()}),...(tone && {tone}),...(font && {font})};
}

const channels=hex=>hex.slice(1).match(/../g).map(value=>Number.parseInt(value,16));
const mix=(a,b,amount)=>{
  const end=channels(b);
  return "#"+channels(a).map((value,index)=>Math.round(value+(end[index]-value)*amount).toString(16).padStart(2,"0")).join("");
};
function luminance(hex) {
  const rgb=channels(hex).map(value=>value/255).map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4);
  return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
}
export function contrast(a,b) {
  const [lo,hi]=[luminance(a),luminance(b)].sort((x,y)=>x-y);
  return (hi+.05)/(lo+.05);
}
const reachesAA=(foreground,backgrounds)=>backgrounds.every(background=>contrast(foreground,background)>=4.5);
function accessible(preferred,backgrounds,toward) {
  if (reachesAA(preferred,backgrounds)) return preferred;
  for (let amount=.04;amount<1;amount+=.04) {
    const candidate=mix(preferred,toward,amount);
    if (reachesAA(candidate,backgrounds)) return candidate;
  }
  return toward;
}

export function themeColors(industry,value) {
  const design=parseThemeDesign(value);
  const selected=design?.palette;
  const base=defaults[industry] || defaults.beauty;
  const [bg,surf,originalPrimary,originalBand,originalText]=palettes[selected]?.colors || base;
  const brand=design?.brand;
  const hue=brand || originalPrimary;
  const tone=design?.tone;
  const dark=tone==="dark" || !tone && luminance(bg)<.18 && !brand;
  const neutral=tone==="cool"?"#f4f7fa":"#faf4eb";
  const paper=dark?(tone?mix("#16191b",hue,.12):bg):brand || tone?mix(neutral,hue,.05):bg;
  const surface=dark?(tone?mix("#24282b",hue,.15):surf):brand || tone?mix(neutral,hue,.12):surf;
  const band=brand || tone?mix(neutral,hue,.29):originalBand;
  const primary=accessible(brand || originalPrimary,[paperForButtons],"#101010");
  const text=accessible(dark?"#f9f5ee":brand || originalText,[paper,surface],dark?"#ffffff":"#101010");
  const bandText=accessible("#202420",[band],"#000000");
  return {paper,surface,primary,band,text,bandText,onPrimary:paperForButtons,
    adjusted:Boolean(brand && (primary!==brand || !dark && text!==brand))};
}

const paperForButtons="#fffaf2";

export function themeStyle(industry,value) {
  const design=parseThemeDesign(value);
  if (!design) return undefined;
  const c=themeColors(industry,design);
  return {"--paper":c.paper,"--surface":c.surface,"--primary":c.primary,"--band":c.band,
    "--text":c.text,"--band-text":c.bandText,"--on-primary":c.onPrimary};
}
