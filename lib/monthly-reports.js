import { uuid } from "./admin-format";

export const reportMetrics=[
  ["visits","Էջերի դիտումներ"],["leads","Հայտեր"],["calls","Զանգի սեղմումներ"],
  ["whatsapp","WhatsApp-ի սեղմումներ"],["viber","Viber-ի սեղմումներ"],["telegram","Telegram-ի սեղմումներ"],
];

export function reportMonth(month) {
  return new Intl.DateTimeFormat("hy-AM",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(month));
}

export function reportPath(id) {
  return typeof id==="string" && uuid.test(id)?"/cabinet/reports?report="+id:"/cabinet";
}
