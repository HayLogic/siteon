export const clientStatuses = {
  new: "Նոր", building: "Կառուցվում է", active: "Ակտիվ",
  unpaid: "Չվճարված", suspended: "Կասեցված", ended: "Ավարտված",
};

export const siteStatuses = { draft: "Սևագիր", live: "Հրապարակված", suspended: "Կասեցված" };
export const paymentStatuses = { pending: "Չվճարված", paid: "Վճարված", void: "Չեղարկված" };
export const requestStatuses = { new: "Նոր", in_progress: "Ընթացքում", done: "Կատարված", closed: "Փակված" };

export function date(value, time = false) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("hy-AM", {
    dateStyle: "medium", ...(time && { timeStyle: "short" }), timeZone: "Asia/Yerevan",
  }).format(new Date(value));
}

export function amd(n) {
  return n == null ? "—" : `${new Intl.NumberFormat("hy-AM").format(n)} ֏`;
}

export const uuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;

export function records(result) {
  if (result.error) throw new Error("Unable to read admin data", { cause: result.error });
  return result.data;
}
