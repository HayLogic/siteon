import { mkdir } from "node:fs/promises";
import sharp from "sharp";
import { examplePayload } from "./example-content.mjs";

// Original geometric drawings. No photographs, stock imagery or third-party marks.
const styles={
  tourism:["#162d3f","#85a9a4","#e9b987",'<path d="M-150 200L-80 55 14 153 73 32 188 200Z" fill="currentColor"/><path d="M34 111 73 32l50 73-46-23-24 25z" fill="#fff3d7"/><path d="M-180 171Q-84 121 188 180v32h-368z" fill="#3e7d77"/>'],
  dental:["#1b3551","#a6c3d7","#f0d6bd",'<rect x="-127" y="27" width="243" height="174" rx="14" fill="currentColor"/><path d="M-144 61 3 8l130 53z" fill="#eaddc9"/><path d="M-37 200v-60a38 38 0 0 1 76 0v60" fill="#415d73"/><path d="M-74 92h35m72 0h37" stroke="#fff3d7" stroke-width="20"/>'],
  beauty:["#472c45","#bd8998","#ebc9ab",'<path d="M0 204Q-22 109 45 37M2 184q-118-50-100-106 77 16 100 106Zm9-44Q34 63 101 75q-9 57-90 65Z" stroke="currentColor" stroke-width="7" fill="none"/><circle cx="50" cy="40" r="29" fill="#f2c9aa"/><circle cx="50" cy="40" r="11" fill="currentColor"/>'],
  shop:["#423027","#af8669","#efca9d",'<path d="M-79 70Q-56 51-49 28h98q7 23 30 42l-9 98q-8 42-70 42t-70-42Z" fill="currentColor"/><ellipse cy="29" rx="49" ry="10" fill="#fff0d1"/><path d="M-60 143Q0 115 60 143m-59 25q26-10 49-8" stroke="#fff0d1" stroke-width="4" fill="none"/>'],
  education:["#163f43","#94b8a4","#efcc86",'<path d="M0 81Q-69 42-152 65v103Q-67 153 0 193q67-40 152-25V65Q69 42 0 81Z" fill="currentColor"/><path d="M0 91v87m-127-82q55-8 106 22m48 0q55-29 102-22" fill="none" stroke="#eee5c6" stroke-width="5"/>'],
  restaurant:["#502631","#bd836a","#e9b495",'<ellipse cy="149" rx="141" ry="57" fill="currentColor"/><ellipse cy="139" rx="102" ry="38" fill="#efe0c5"/><path d="M-54 133q44-66 103-9 55 51-54 37z" fill="#b26343"/><path d="M-17 143q43-10 39-53" fill="none" stroke="#547945" stroke-width="7"/><circle cx="51" cy="146" r="12" fill="#d99754"/>'],
};
for(const example of examplePayload()){
  const [dark,mid,light,motif]=styles[example.industry];
  const dir="public/example-assets/"+example.slug;
  await mkdir(dir,{recursive:true});
  const svg=(width,height,body)=>Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">${body}</svg>`);
  const scene=(index,hero)=>{
    const w=hero?1440:640,h=hero?820:470;
    return svg(w,h,`
      <defs><linearGradient id="paper"><stop stop-color="${dark}"/><stop offset="1" stop-color="${mid}"/></linearGradient>
      <radialGradient id="halo"><stop stop-color="${light}"/><stop offset="1" stop-color="${mid}"/></radialGradient></defs>
      <rect width="${w}" height="${h}" fill="url(#paper)"/>
      <circle cx="${hero?1090:390}" cy="${hero?345:206}" r="${hero?310:178}" fill="url(#halo)" opacity=".85"/>
      <g fill="none" stroke="${light}" opacity=".4">${Array.from({length:5},(_,i)=>`<ellipse cx="${hero?1080:374}" cy="${hero?381:239}" rx="${(hero?185:115)+i*18}" ry="${(hero?136:90)+i*12}" transform="rotate(${index*12} ${hero?1080:374} ${hero?381:239})"/>`).join("")}</g>
      <path d="M0 ${h-82}Q${w*.43} ${h-164} ${w} ${h-64}V${h}H0Z" fill="${dark}" opacity=".52"/>
      <g transform="translate(${hero?1052:320} ${hero?215:127}) scale(${hero?2.3:1.32})" color="${index%3===0?dark:light}">${motif}</g>
      <circle cx="${hero?1300:530}" cy="${hero?124:68}" r="${hero?13:7}" fill="#fff3d7"/>
    `);
  };
  await sharp(scene(0,true)).webp({quality:82}).toFile(dir+"/hero.webp");
  for(let i=1;i<=4;i++) await sharp(scene(i,false)).webp({quality:80}).toFile(dir+"/item-"+i+".webp");
  const seal=svg(200,200,`<circle cx="100" cy="100" r="92" fill="${dark}"/><circle cx="100" cy="100" r="78" fill="none" stroke="${light}" stroke-width="3"/><g transform="translate(100 43) scale(.44)" color="${light}">${motif}</g>`);
  await sharp(seal).webp({quality:90}).toFile(dir+"/logo.webp");
  for(let i=1;i<=(example.products?.length || 0);i++){
    const type=Math.floor((i-1)/4);
    const shape=type===0?`<path d="M205 150h230l-20 131q-10 67-95 67t-95-67z" fill="${dark}"/><ellipse cx="320" cy="150" rx="115" ry="25" fill="${mid}"/>`:
      type===1?`<path d="M181 171q99-60 269 2l30 155q-153-63-301 0z" fill="${mid}"/><path d="M202 202q119-46 238 8m-232 40q109-47 241 6" stroke="${light}" stroke-width="8" fill="none"/>`:
      `<rect x="210" y="107" width="220" height="246" rx="9" fill="${mid}"/><path d="M241 108v245m18-177h137m-137 34h113m-113 34h125" stroke="${light}" stroke-width="5"/>`;
    await sharp(svg(640,470,`<rect width="640" height="470" fill="${light}"/><ellipse cx="320" cy="355" rx="192" ry="43" fill="${mid}" opacity=".38"/><g transform="rotate(${(i%4-1)*9} 320 235)">${shape}</g>`)).webp({quality:80}).toFile(dir+"/product-"+i+".webp");
  }
}
