import { validCoordinate } from "../tenant/map.js";
export const weekdays = {
  mon: "Երկուշաբթի", tue: "Երեքշաբթի", wed: "Չորեքշաբթի", thu: "Հինգշաբթի",
  fri: "Ուրբաթ", sat: "Շաբաթ", sun: "Կիրակի",
};
export const blockTitles = {
  quick_answer:"Կարճ պատասխան",hero:"Վերնամաս",services:"Ծառայություններ և գներ",about:"Մեր մասին",gallery:"Պատկերասրահ",
  testimonials:"Կարծիքներ",faq:"Հարցեր և պատասխաններ",map:"Քարտեզ",booking:"Ամրագրում",contacts:"Կապ",footer:"Ստորագիր",
};

export const placeholderPattern = /\[[^\[\]\r\n]+\]/;
export function hasPlaceholder(value) {
  if (typeof value==="string") return placeholderPattern.test(value);
  return value && typeof value==="object" && Object.values(value).some(hasPlaceholder);
}

export function blockFields(schema,type) {
  const key=type==="contact"?"contacts":type;
  return schema.find(block=>block?.type===key)?.fields || [];
}

export function fieldError(field, value) {
  if (field.required && (value==null || typeof value==="string" && !value.trim())) return "Լրացրեք այս դաշտը։";
  if (typeof value!=="string") return "";
  const text=value.trim();
  if (text && field.variant==="latitude" && !validCoordinate(text,90)) return "Մուտքագրեք լայնություն՝ −90-ից 90։";
  if (text && field.variant==="longitude" && !validCoordinate(text,180)) return "Մուտքագրեք երկայնություն՝ −180-ից 180։";
  if (!text || placeholderPattern.test(text) && text.startsWith("[") && text.endsWith("]") && field.type!=="time") return "";
  if (text.length>(field.type==="textarea"?4000:250)) return "Տեքստը չափազանց երկար է։";
  if (field.type==="phone" && !/^\+?[0-9]{7,15}$/.test(text.replace(/[ ()-]/g,""))) return "Մուտքագրեք վավեր հեռախոսահամար։";
  if (field.type==="email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return "Մուտքագրեք վավեր էլ․ փոստ։";
  if (field.type==="url" && !/^https?:\/\/[A-Za-z0-9][^\s]*$/.test(text)) return "Մուտքագրեք http:// կամ https:// հղում։";
  if (field.type==="price" && !/^[0-9][0-9 ,]*(\.[0-9]{1,2})?( ?֏)?$/.test(text)) return "Մուտքագրեք գինը թվերով։";
  if (field.type==="time" && !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(text)) return "Մուտքագրեք ժամը ԺԺ:ՐՐ ձևաչափով։";
  if (field.key==="telegram" && !/^@?[A-Za-z][A-Za-z0-9_]{4,31}$/.test(text)) return "Մուտքագրեք Telegram-ի վավեր օգտանուն։";
  return "";
}

export function validateBlocks(blocks,schema) {
  return !blocks.some(block=>!block || !block.content || blockFields(schema,block.type).some(field=>{
    const value=block.content?.[field.key];
    if (field.type==="repeatable" && Array.isArray(value)) {
      return value.length>40 || value.some(row=>!row || field.fields.some(child=>fieldError(child,row[child.key])));
    }
    return fieldError(field,value);
  }));
}
