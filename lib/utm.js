export const utmKeys=["utm_source","utm_medium","utm_campaign","utm_term","utm_content","utm_id"];

export function utmValues(entries) {
  const candidates=new Map();
  for (const [key,value] of entries) {
    if (/^utm_[a-z0-9_]{1,40}$/.test(key) && typeof value==="string" && value.trim() && !candidates.has(key)) {
      candidates.set(key,value.trim().slice(0,160));
    }
  }
  let budget=3400;
  const encoder=new TextEncoder();
  const result={};
  for (const key of new Set([...utmKeys,...candidates.keys()])) {
    if (Object.keys(result).length>=24) break;
    const value=candidates.get(key);
    if (!value) continue;
    const size=encoder.encode(key+value).length+16;
    if (size>budget) continue;
    result[key]=value;
    budget-=size;
  }
  return result;
}
