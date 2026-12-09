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

export const industryNames = {
  beauty: "Գեղեցկության սրահ", dental: "Ատամնաբուժական կլինիկա",
  restaurant: "Ռեստորան և սրճարան", auto: "Ավտոսերվիս", education: "Կրթական կենտրոն",
};

export const auditEntities = {
  workspaces:"Բիզնես", users:"Օգտատեր", workspace_members:"Անդամակցություն", plans:"Փաթեթ",
  subscriptions:"Բաժանորդագրություն", payments:"Վճարում", templates:"Շաբլոն", sites:"Կայք",
  pages:"Էջ", site_versions:"Հրապարակված տարբերակ", leads:"Հայտ", pipeline_stages:"Վաճառքի փուլ",
  contacts:"Կոնտակտ", notes:"Նշում", tasks:"Առաջադրանք", change_requests:"Փոփոխության հարցում",
  analytics_daily:"Այցերի վիճակագրություն", billing_reminders:"Վճարման հիշեցում",
  support_sessions:"Աջակցության դիտում",
};
