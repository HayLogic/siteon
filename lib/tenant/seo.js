import { assetUrl, blocksOf, clean, contactLinks, itemsOf } from "./content.js";
import { languageAlternates,tenantPage,tenantPageLabels,tenantPath } from "./pages.js";
import { localizedCatalog,tenantUi } from "./languages.js";
import { schemaOpeningHours } from "./hours.js";

import { quickAnswer,tenantFaq,verifiedText } from "./guide.js";
import { tenantMap,validCoordinate } from "./map.js";
import { workingHoursText } from "./hours.js";

const industries={
  beauty:"BeautySalon", dental:"Dentist", restaurant:"Restaurant", auto:"AutoRepair", education:"EducationalOrganization", shop:"Store",
};

export function canonicalOrigin(site) {
  const custom=clean(site.customDomain).toLowerCase().replace(/\.$/,"");
  const valid=custom.length<=253 && custom.includes(".") &&
    custom.split(".").every(label=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label));
  return "https://"+(valid?custom:site.subdomain+".siteon.am");
}

export function canonicalUrl(site,page) {
  return canonicalOrigin(site)+tenantPath(page);
}

export function pageSeo(site,page) {
  const home=tenantPage(site,page,"");
  const hero=blocksOf(page,"hero")[0]?.content;
  const main=blocksOf(page).find(block=>["about","services","contact","contacts","booking"].includes(block.type))?.content;
  const summary=itemsOf(main || {}).slice(0,4).map(item=>clean(item?.name || item)).filter(Boolean).join(", ");
  const locale=page.locale || "hy";
  const label=clean(page.seo?.pageHeading) || tenantUi(locale)[page.slug || "home"] || page.title;
  const title=clean(page.seo?.title) || (page.slug ? `${label} · ${site.name}` : clean(hero?.title) || site.name);
  const description=(clean(page.seo?.description) || quickAnswer(page) || clean(hero?.text) || clean(main?.text) ||
    summary || clean(main?.address) || `${label} · ${site.name}`).slice(0,200);
  const canonical=canonicalUrl(site,page);
  const languages=Object.fromEntries(Object.entries(languageAlternates(site,page)).map(([code,path])=>[code,canonicalOrigin(site)+path]));
  if (languages.hy) languages["x-default"]=languages.hy;
  const heroImage=assetUrl(site.workspaceId,hero?.image || blocksOf(home,"hero")[0]?.content.image);
  const logo=assetUrl(site.workspaceId,{path:site.logoPath});
  const image=assetUrl(site.workspaceId,page.product?.photos[0]) || heroImage || logo;
  return {
    title,description,alternates:{canonical,languages},
    openGraph:{type:"website",title,description,url:canonical,siteName:site.name,
      locale:({en:"en_US",ru:"ru_RU"})[page.locale] || "hy_AM",
      ...(image && {images:[{url:image,alt:page.product?.name || (heroImage ? clean((hero?.image || blocksOf(home,"hero")[0]?.content.image)?.alt) : site.name)}]})},
    ...(logo && {icons:{icon:{url:"/favicon.png?v="+encodeURIComponent(site.logoPath),type:"image/png",sizes:"64x64"}}}),
    ...((site.test || !isIndexable(page)) && {"robots":{index:false,follow:false}}),
  };
}

function contactContent(site,page={}) {
  const contactPage=tenantPage(site,page,"contact") || page;
  return (blocksOf(contactPage,"contacts")[0] || blocksOf(contactPage,"contact")[0])?.content || {};
}

function cityFromAddress(contact) {
  const address=verifiedText(contact.address);
  const prefix=address.split(",")[0].trim();
  return verifiedText(contact.areaServed) || (address.includes(",") && /^[\p{L}\p{M} -]+$/u.test(prefix)?prefix:"");
}

export function isIndexable(page) {
  return !page.noindex && page.seo?.noindex!==true && !["shop/cart","shop/confirmation"].includes(page.slug);
}

export function structuredData(site,page) {
  const origin=canonicalOrigin(site);
  const canonical=canonicalUrl(site,page);
  const businessId=origin+"/#business";
  const contactPage=tenantPage(site,page,"contact") || page;
  const contact=contactContent(site,page);
  const map=blocksOf(contactPage,"map")[0]?.content;
  const address=clean(contact.address) || clean(map?.address);
  const links=contactLinks(contact);
  const phone=links.find(link=>link.kind==="call")?.href.slice(4);
  const sameAs=[...new Set(links.filter(link=>["instagram","facebook","tiktok","telegram"].includes(link.kind)).map(link=>link.href))];
  const location=tenantMap({...contact,address});
  const latitude=clean(contact.latitude),longitude=clean(contact.longitude);
  const areaServed=cityFromAddress(contact);
  const languages=[...new Set((site.pages || [page]).map(entry=>entry.locale || "hy"))]
    .filter(locale=>["hy","ru","en"].includes(locale));
  const image=assetUrl(site.workspaceId,blocksOf(page,"hero")[0]?.content.image);
  const subtype=industries[site.industry];
  const logo=assetUrl(site.workspaceId,{path:site.logoPath});
  const openingHours=schemaOpeningHours(contact.hours);
  const graph=[];
  if (page.product) {
    const p=page.product;
    const images=p.photos.map(pic=>assetUrl(site.workspaceId,pic)).filter(Boolean);
    graph.push({"@type":"Product",name:p.name,sku:p.slug,...(verifiedText(p.short || p.description) && {description:verifiedText(p.short || p.description)}),
      ...(images.length && {image:images}),offers:{"@type":"Offer",url:canonical,price:Number(p.price),priceCurrency:"AMD",
        availability:"https://schema.org/"+({available:"InStock",preorder:"PreOrder",soldout:"OutOfStock"})[p.status]}});
  }
  if (!site.example && (!page.slug || page.slug==="contact")) graph.push({
    "@type":subtype ? ["LocalBusiness",subtype] : "LocalBusiness","@id":businessId,
    name:site.name,url:origin+"/",
    ...(verifiedText(address) && {address:{"@type":"PostalAddress",streetAddress:address}}),
    currenciesAccepted:"AMD",
    ...(phone && {telephone:phone,contactPoint:{"@type":"ContactPoint",telephone:phone,contactType:"customer service",
      ...(languages.length && {availableLanguage:languages})}}),
    ...(sameAs.length && {sameAs}), ...(location && {hasMap:location.open}),
    ...(location && validCoordinate(latitude,90) && validCoordinate(longitude,180) &&
      {geo:{"@type":"GeoCoordinates",latitude:Number(latitude),longitude:Number(longitude)}}),
    ...(areaServed && {areaServed}), ...(verifiedText(contact.priceRange) && {priceRange:verifiedText(contact.priceRange)}),
    ...(image && {image}),
    ...(logo && {logo}), ...(openingHours && {openingHours}),
  });
  if (page.slug) graph.push({"@type":"BreadcrumbList",itemListElement:[
    {"@type":"ListItem",position:1,name:tenantPageLabels[""],item:canonicalUrl(site,{slug:"",locale:page.locale})},
    ...(page.slug.startsWith("shop/")?[{"@type":"ListItem",position:2,name:tenantPageLabels.shop,item:origin+"/shop"}]:[]),
    {"@type":"ListItem",position:page.slug.startsWith("shop/")?3:2,name:tenantPageLabels[page.slug] || page.title,item:canonical},
  ]});
  const questions=tenantFaq(site,page)?.content.items || [];
  if (questions.length) graph.push({"@type":"FAQPage","@id":canonical+"#faq",
    mainEntity:questions.map(item=>({"@type":"Question",name:item.question,
      acceptedAnswer:{"@type":"Answer",text:item.answer}}))});
  const services=blocksOf(page,"services").flatMap(block=>itemsOf(block.content))
    .map(item=>typeof item==="string"?{name:item}:item).filter(item=>verifiedText(item?.name));
  services.forEach((item,index)=>graph.push({"@type":"Service","@id":canonical+"#service-"+(index+1),
    name:item.name,...(!site.example && {provider:{"@id":businessId}}),url:canonical,
    ...(verifiedText(item.description) && {description:item.description})}));
  return {"@context":"https://schema.org","@graph":graph.map(node=>({...node,inLanguage:page.locale || "hy"}))};
}

export function serializeSchema(data) {
  return JSON.stringify(data).replace(/</g,"\\u003c");
}

const aiBots=["GPTBot","OAI-SearchBot","Google-Extended","ClaudeBot","Claude-SearchBot","PerplexityBot","Applebot-Extended"];
const xmlEscape=value=>value.replace(/[<>&'"]/g,c=>({"<":"&lt;",">":"&gt;","&":"&amp;","'":"&apos;",'"':"&quot;"})[c]);

export function siteSeoFile(file,site,geo) {
  const origin=canonicalOrigin(site);
  if (file==="robots.txt") {
    const base=site.test?"Disallow: /":"Allow: /";
    const ai=aiBots.map(bot=>"User-agent: "+bot+"\n"+(geo&&!site.test?"Allow: /":"Disallow: /")).join("\n\n");
    return {type:"text/plain",body:"User-agent: *\n"+base+"\n\n"+ai+(site.example?"\n":"\n\nSitemap: "+origin+"/sitemap.xml\n")};
  }
  if (file==="sitemap.xml") {
    const pages=indexPages(site);
    return {type:"application/xml",body:'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
      +pages.map(page=>{
        const updated=page.slug?.startsWith("shop")?site.shop?.updatedAt:null;
        const stamp=Math.max(Date.parse(site.publishedAt)||0,Date.parse(updated)||0);
        return "<url><loc>"+xmlEscape(canonicalUrl(site,page))+"</loc>"+(stamp?"<lastmod>"+new Date(stamp).toISOString()+"</lastmod>":"")+"</url>";
      }).join("\n")+"\n</urlset>\n"};
  }
  if (file==="llms.txt" && geo && !site.test) return {type:"text/plain",body:llmsText(site)};
  return null;
}

export function indexPages(site) {
  const locales=["hy",...Object.keys(site.languages || {}).filter(code=>["ru","en"].includes(code))];
  const pages=[...site.pages.filter(page=>locales.includes(page.locale || "hy")),...locales.flatMap(locale=>{
    const shop=localizedCatalog(site.shop,site.languages?.[locale]);
    const catalog=locale==="hy" || tenantPage(site,{locale},"shop");
    return [{slug:"privacy",locale,title:tenantUi(locale).privacy},
      ...(catalog?(shop?.categories || []).map(item=>({slug:"shop/category/"+item.slug,locale,title:item.name,category:item})):[]),
      ...(catalog?(shop?.products || []).map(item=>({slug:"shop/"+item.slug,locale,title:item.name,product:item})):[])];
  })];
  return [...new Map(pages.filter(isIndexable).map(page=>[canonicalUrl(site,page),page])).values()];
}

function llmsText(site) {
  return ["hy",...Object.keys(site.languages || {}).filter(code=>["ru","en"].includes(code))]
    .map(locale=>llmsLocale(site,locale)).join("\n");
}
function llmsLocale(site,locale) {
  const home=site.pages.find(page=>!page.slug && (page.locale || "hy")===locale) || {locale};
  const contact=contactContent(site,home);
  const details=contactLinks(contact).map(link=>`- ${line(link.label)}: ${link.href}`);
  if (verifiedText(contact.address)) details.push("- Հասցե՝ "+line(contact.address));
  const hours=verifiedText(workingHoursText(contact.hours));
  if (hours) details.push("- Աշխատանքային ժամեր՝ "+line(hours));
  const summary=quickAnswer(home) || verifiedText(blocksOf(home,"hero")[0]?.content.text);
  const index=indexPages(site).filter(page=>(page.locale || "hy")===locale);
  const commerce=index.flatMap(page=>page.product?[catalogLine(page.product,canonicalUrl(site,page))]:
    blocksOf(page,"services").flatMap(block=>itemsOf(block.content)).map(item=>
      catalogLine(typeof item==="string"?{name:item}:item,canonicalUrl(site,page))));
  const faq=[...new Map(index.flatMap(page=>tenantFaq(site,page)?.content.items || [])
    .map(item=>[item.question+"\n"+item.answer,item])).values()];
  return [`# ${line(site.name)} (${locale})`,summary && `> ${line(summary)}`,section("Կոնտակտներ",details),
    section("Էջեր",index.map(page=>`- [${line(page.title || tenantPageLabels[page.slug] || site.name)}](${canonicalUrl(site,page)})`)),
    section("Ծառայություններ և ապրանքներ",commerce.filter(Boolean)),
    section("Հարցեր և պատասխաններ",faq.map(item=>`- ${line(item.question)} — ${line(item.answer)}`))].filter(Boolean).join("\n\n")+"\n";
}

function line(value) {
  return clean(value).replace(/[\r\n\[\]]/g," ");
}
function section(title,lines) {
  return lines.length?`## ${title}\n${lines.join("\n")}`:"";
}
function catalogLine(item,url) {
  const name=verifiedText(item?.name);
  if (!name) return "";
  const price=verifiedText(String(item.price ?? ""));
  return `- [${line(name)}](${url})${price?" — "+line(price)+(/^[0-9][0-9 ,]*(?:\.[0-9]{1,2})?$/.test(price)?" ֏":""):""}`;
}
