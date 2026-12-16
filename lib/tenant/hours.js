import { weekdays } from "../editor/fields.js";

const days=["Mo","Tu","We","Th","Fr","Sa","Su"];
const shortDays=["Երկ","Երք","Չրք","Հնգ","Ուրբ","Շբթ","Կիր"];
const dayIndex=new Map(Object.values(weekdays).flatMap((label,index)=>[[label,index],[shortDays[index],index]]));
const span=/^([\p{L}]+)(?:\s*[-–—]\s*([\p{L}]+))?\s*[՝:]\s*((?:[01]\d|2[0-3]):[0-5]\d)\s*[-–—]\s*((?:[01]\d|2[0-3]):[0-5]\d)$/u;

export function workingHoursText(value) {
  if (typeof value==="string") return value;
  if (!Array.isArray(value)) return "";
  return Object.entries(weekdays).flatMap(([day,label])=>{
    const row=value.find(item=>item?.day===day && item.from && item.to);
    return row?[`${label}՝ ${row.from}–${row.to}`]:[];
  }).join("\n");
}

export function schemaOpeningHours(value) {
  const lines=workingHoursText(value).split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
  if (!lines.length || lines.length>7) return null;
  const seen=new Set();
  const openingHours=[];
  for (const line of lines) {
    const match=span.exec(line);
    if (!match) return null;
    const [,first,last,opens,closes]=match;
    const start=dayIndex.get(first);
    const end=dayIndex.get(last || first);
    if (start===undefined || end===undefined || start>end || opens>=closes) return null;
    const range=days.slice(start,end+1);
    if (range.some(day=>seen.has(day))) return null;
    range.forEach(day=>seen.add(day));
    openingHours.push(`${range.join(",")} ${opens}-${closes}`);
  }
  return openingHours;
}
