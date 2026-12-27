import { tenantUi } from "./languages.js";
export function clean(value) {
  return typeof value === "string" ? value.trim() : "";
}

export function blocksOf(page, type) {
  return (Array.isArray(page?.blocks) ? page.blocks : []).filter(block =>
    block?.enabled === true && (!type || block.type === type) && block.content &&
    typeof block.content === "object" && !Array.isArray(block.content));
}

export function itemsOf(content, field = "items") {
  return Array.isArray(content[field]) ? content[field].filter(item => item !== null) : [];
}

export function assetUrl(workspace, image) {
  const path = clean(image?.path);
  if (/^example-assets\/example-(?:tour|clinic|beauty|shop|education|restaurant)\/[a-z0-9-]+\.webp$/.test(path)) return "/"+path;
  const segments = path.split("/");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url || !workspace || segments.length < 2 || segments[0] !== workspace ||
      segments.some(part => !/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(part))) return null;
  return new URL("/storage/v1/object/public/tenant-public/" + segments.join("/"), url).href;
}

export function contactLinks(content,locale) {
  const ui=tenantUi(locale);
  const phone = clean(content.phone).replace(/[ ()-]/g, "");
  const email = clean(content.email);
  const telegram = clean(content.telegram).replace(/^@/, "");
  const phoneValid = /^\+?[0-9]{7,15}$/.test(phone);
  const social=[["instagram","Instagram"],["facebook","Facebook"],["tiktok","TikTok"]].flatMap(([key,label])=>{
    const link=URL.parse(clean(content[key]));
    return link?.protocol==="https:" && !link.username && !link.password?[{kind:key,href:link.href,label:label+" "+ui.social}]:[];
  });
  return [
    phoneValid && { kind: "call", track: true, href: "tel:" + phone, label: ui.call+" "+phone, phone: clean(content.phone) },
    /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(email) &&
      { href: "mailto:" + email, label: email },
    phoneValid && content.whatsapp === true &&
      { kind: "whatsapp", track: true, href: "https://wa.me/" + phone.replace(/^\+/, ""), label: !locale || locale==="hy"?"Գրել WhatsApp-ով":ui.write+" WhatsApp" },
    phoneValid && content.viber === true &&
      { kind: "viber", track: true, href: "viber://chat?number=" + encodeURIComponent(phone), label: !locale || locale==="hy"?"Գրել Viber-ով":ui.write+" Viber" },
    /^[a-zA-Z][a-zA-Z0-9_]{4,31}$/.test(telegram) &&
      { kind: "telegram", track: true, href: "https://t.me/" + telegram, label: !locale || locale==="hy"?"Գրել Telegram-ով":ui.write+" Telegram" },
    ...social,
  ].filter(Boolean);
}
