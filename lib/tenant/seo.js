import { assetUrl, blocksOf, clean, contactLinks, itemsOf } from "./content";
import { tenantPage,tenantPageLabels,tenantPath } from "./pages";
import { schemaOpeningHours } from "./hours";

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
  const label=tenantPageLabels[page.slug] || page.title;
  const title=clean(page.seo?.title) || (page.slug ? `${label} · ${site.name}` : clean(hero?.title) || site.name);
  const description=(clean(page.seo?.description) || clean(hero?.text) || clean(main?.text) ||
    summary || clean(main?.address) || `${label} · ${site.name}`).slice(0,200);
  const canonical=canonicalUrl(site,page);
  const heroImage=assetUrl(site.workspaceId,hero?.image || blocksOf(home,"hero")[0]?.content.image);
  const logo=assetUrl(site.workspaceId,{path:site.logoPath});
  const image=assetUrl(site.workspaceId,page.product?.photos[0]) || heroImage || logo;
  return {
    title,description,alternates:{canonical},
    openGraph:{type:"website",title,description,url:canonical,siteName:site.name,
      locale:({en:"en_US",ru:"ru_RU"})[page.locale] || "hy_AM",
      ...(image && {images:[{url:image,alt:page.product?.name || (heroImage ? clean((hero?.image || blocksOf(home,"hero")[0]?.content.image)?.alt) : site.name)}]})},
    ...(logo && {icons:{icon:{url:"/favicon.png?v="+encodeURIComponent(site.logoPath),type:"image/png",sizes:"64x64"}}}),
    ...((site.test || page.noindex) && {"robots":{index:false,follow:false}}),
  };
}

function verifiedText(value) {
  const text=clean(value);
  return text && !/\[Փոխարինեք\]|Նմուշ|Օրինակային տեքստ|^\[/.test(text);
}

export function structuredData(site,page) {
  const origin=canonicalOrigin(site);
  const canonical=canonicalUrl(site,page);
  const businessId=origin+"/#business";
  const contactPage=tenantPage(site,page,"contact") || page;
  const contact=(blocksOf(contactPage,"contacts")[0] || blocksOf(contactPage,"contact")[0])?.content || {};
  const map=blocksOf(contactPage,"map")[0]?.content;
  const address=clean(contact.address) || clean(map?.address);
  const phone=contactLinks(contact).find(link=>link.kind==="call");
  const image=assetUrl(site.workspaceId,blocksOf(page,"hero")[0]?.content.image);
  const subtype=industries[site.industry];
  const logo=assetUrl(site.workspaceId,{path:site.logoPath});
  const openingHours=schemaOpeningHours(contact.hours);
  const graph=[];
  if (page.product) {
    const p=page.product;
    const images=p.photos.map(pic=>assetUrl(site.workspaceId,pic)).filter(Boolean);
    graph.push({"@type":"Product",name:p.name,sku:p.slug,description:p.short || p.description,
      ...(images.length && {image:images}),offers:{"@type":"Offer",url:canonical,price:Number(p.price),priceCurrency:"AMD",
        availability:"https://schema.org/"+({available:"InStock",preorder:"PreOrder",soldout:"OutOfStock"})[p.status]}});
  }
  if (!site.example && (!page.slug || page.slug==="contact")) graph.push({
    "@type":subtype ? ["LocalBusiness",subtype] : "LocalBusiness","@id":businessId,
    name:site.name,url:origin+"/",
    ...(verifiedText(address) && {address:{"@type":"PostalAddress",streetAddress:address}}),
    ...(phone && {telephone:phone.href.slice(4)}), ...(image && {image}),
    ...(logo && {logo}), ...(openingHours && {openingHours}),
  });
  if (page.slug) graph.push({"@type":"BreadcrumbList",itemListElement:[
    {"@type":"ListItem",position:1,name:tenantPageLabels[""],item:canonicalUrl(site,{slug:"",locale:page.locale})},
    ...(page.slug.startsWith("shop/")?[{"@type":"ListItem",position:2,name:tenantPageLabels.shop,item:origin+"/shop"}]:[]),
    {"@type":"ListItem",position:page.slug.startsWith("shop/")?3:2,name:tenantPageLabels[page.slug] || page.title,item:canonical},
  ]});
  const questions=blocksOf(page,"faq").flatMap(block=>itemsOf(block.content))
    .filter(item=>verifiedText(item?.question) && verifiedText(item?.answer));
  if (page.slug==="services" && questions.length) graph.push({"@type":"FAQPage","@id":canonical+"#faq",
    mainEntity:questions.map(item=>({"@type":"Question",name:item.question,
      acceptedAnswer:{"@type":"Answer",text:item.answer}}))});
  const services=blocksOf(page,"services").flatMap(block=>itemsOf(block.content))
    .map(item=>typeof item==="string"?{name:item}:item).filter(item=>verifiedText(item?.name));
  services.forEach((item,index)=>graph.push({"@type":"Service","@id":canonical+"#service-"+(index+1),
    name:item.name,...(!site.example && {provider:{"@id":businessId}}),url:canonical,
    ...(verifiedText(item.description) && {description:item.description})}));
  return {"@context":"https://schema.org","@graph":graph};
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
    const urls=[...new Set([...site.pages,{slug:"privacy"},...(site.shop?.categories || []).map(item=>({slug:"shop/category/"+item.slug})),
      ...(site.shop?.products || []).map(item=>({slug:"shop/"+item.slug}))].map(page=>canonicalUrl(site,page)))];
    return {type:"application/xml",body:'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
      +urls.map(url=>"<url><loc>"+xmlEscape(url)+"</loc><lastmod>"+new Date(site.publishedAt).toISOString()+"</lastmod></url>").join("\n")
      +"\n</urlset>\n"};
  }
  if (file==="llms.txt" && geo) {
    const line=value=>clean(value).replace(/[\r\n\[\]]/g," ");
    return {type:"text/plain",body:"# "+line(site.name)+"\n\n## Էջեր\n"+
      site.pages.map(page=>"- ["+line(page.title)+"]("+canonicalUrl(site,page)+")").join("\n")+"\n"};
  }
  return null;
}
