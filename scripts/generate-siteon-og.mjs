import { readFile } from "node:fs/promises";
import sharp from "sharp";

const width=1200, height=630, background="#F3F0FF";
const logo=await readFile(new URL("../brand/siteon-logo-light.svg",import.meta.url));
const layer=await sharp(logo,{density:240}).resize({width:760,height:180,fit:"inside"}).png().toBuffer();
await sharp({create:{width,height,channels:3,background}})
  .composite([{input:layer,gravity:"centre"}]).png()
  .toFile(new URL("../public/siteon-og.png",import.meta.url).pathname);
