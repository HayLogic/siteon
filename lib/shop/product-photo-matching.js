import { editorPhotoMaxBytes,editorPhotoTypes } from "../editor/image-formats.js";

export const productPhotoLimit=5;

export function matchProductPhotos(files,products) {
  const indexes=new Map();
  products.forEach(({slug},index)=>{
    const key=slug.trim().toLowerCase();
    indexes.set(key,indexes.has(key)?null:index);
  });
  const candidates=new Map();
  const unmatched=[];

  for (const file of files) {
    const stem=file.name.toLowerCase().replace(/\.[^.]+$/,"");
    const suffix=/^(.+)-([2-5])$/.exec(stem);
    const exact=indexes.has(stem);
    const index=indexes.get(exact?stem:suffix?.[1]);
    if (!editorPhotoTypes.includes(file.type)) unmatched.push({file,reason:"format"});
    else if (!file.size || file.size>editorPhotoMaxBytes) unmatched.push({file,reason:"size"});
    else if (index===undefined) unmatched.push({file,reason:"missing"});
    else if (index===null) unmatched.push({file,reason:"ambiguous"});
    else {
      const slot=exact?1:Number(suffix[2]);
      if (!candidates.has(index)) candidates.set(index,new Map());
      const slots=candidates.get(index);
      if (slots.has(slot)) unmatched.push({file,reason:"duplicate"});
      else slots.set(slot,file);
    }
  }

  const matched=[];
  for (const [index,slots] of candidates) {
    const product=products[index];
    const remaining=Math.max(0,productPhotoLimit-product.photos.length);
    const ordered=[...slots].sort(([a],[b])=>a-b).map(([,file])=>file);
    if (remaining) matched.push({index,product,files:ordered.slice(0,remaining)});
    unmatched.push(...ordered.slice(remaining).map(file=>({file,reason:"limit"})));
  }
  return {matched,unmatched};
}
