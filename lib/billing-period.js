import { date } from "./admin-format";

export function periodLabel(start, end) {
  return `${date(start)} – ${date(end)}`;
}

export function billingPeriod(subscription, now = new Date()) {
  const { postpaid, next_charge_at: due, billing_anchor_day: anchor } = subscription;
  if (!postpaid || !due) return null;

  const end = new Date(due);
  const year = end.getUTCFullYear();
  const month = end.getUTCMonth();
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const start = new Date(Date.UTC(year, month - 1, Math.min(anchor, lastDay))).toISOString().slice(0, 10);
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Yerevan" }).format(now);
  const daysUntilDue = (end.getTime() - Date.parse(today)) / 86400000;
  return { label: periodLabel(start, due), upcoming: daysUntilDue > 0 && daysUntilDue <= 3 };
}
