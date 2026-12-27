import { tenantUi } from "../tenant/languages.js";
export const availability={available:"Առկա է",preorder:"Պատվերով",soldout:"Վերջացել է"};
export const orderStatuses={new:"Նոր",confirmed:"Հաստատված",shipped:"Առաքված",paid:"Վճարված",cancelled:"Չեղարկված"};
export const deliveryMethods={delivery:"Առաքում",pickup:"Ինքնուրույն վերցնում"};
export const price=value=>new Intl.NumberFormat("en-US").format(value)+" ֏";
export const productPath=slug=>"/shop/"+encodeURIComponent(slug);
export const categoryPath=slug=>"/shop/category/"+encodeURIComponent(slug);

export function shopPage(site,segments=[],locale="hy") {
  if (site.industry!=="shop" || !site.shop || segments[0]!=="shop") return null;
  const [,segment,categorySlug]=segments;
  const base=site.pages.find(p=>p.slug==="shop" && (p.locale || "hy")===locale);
  if (!base) return null;
  if (segments.length===1) return base;
  if (segments.length===2 && (segment==="cart" || segment==="confirmation")) {
    return {...base,slug:"shop/"+segment,title:tenantUi(locale)[segment==="cart"?"cart":"orderAccepted"],seo:{},noindex:true};
  }
  if (segment==="category" && segments.length===3) {
    const category=site.shop.categories.find(entry=>entry.slug===categorySlug);
    if (category) return {...base,slug:segments.join("/"),title:category.name,seo:{},category};
  }
  if (segments.length===2) {
    const product=site.shop.products.find(entry=>entry.slug===segment);
    if (product) return {...base,slug:segments.join("/"),title:product.name,seo:{description:product.short || product.description},product};
  }
  return null;
}
