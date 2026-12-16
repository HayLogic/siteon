import { assetUrl, blocksOf, clean, contactLinks, itemsOf } from "./content";
import { schemaOpeningHours } from "./hours";

const industries={
  beauty:"BeautySalon", dental:"Dentist", restaurant:"Restaurant", auto:"AutoRepair", education:"EducationalOrganization",
};

export function canonicalOrigin(site) {
  const custom=clean(site.customDomain).toLowerCase().replace(/\.$/,"");
  const valid=custom.length<=253 && custom.includes(".") &&
    custom.split(".").every(label=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label));
  return "https://"+(valid?custom:site.subdomain+".siteon.am");
}

export function canonicalUrl(site,page) {
  const locale=["en","ru"].includes(page.locale)?page.locale:"";
  const parts=[locale,...clean(page.slug).split("/")].filter(part=>part && ![".",".."].includes(part));
  return canonicalOrigin(site)+"/"+parts.map(encodeURIComponent).join("/");
}

export function pageSeo(site,page) {
  const hero=blocksOf(page,"hero")[0]?.content;
  const about=blocksOf(page,"about")[0]?.content;
  const title=clean(page.seo?.title) || clean(page.title) || site.name;
  const description=(clean(page.seo?.description) || clean(hero?.text) || clean(about?.text) || site.name).slice(0,200);
  const canonical=canonicalUrl(site,page);
  const heroImage=assetUrl(site.workspaceId,hero?.image);
  const logo=assetUrl(site.workspaceId,{path:site.logoPath});
  const image=heroImage || logo;
  return {
    title,description,alternates:{canonical},
    openGraph:{type:"website",title,description,url:canonical,siteName:site.name,
      locale:({en:"en_US",ru:"ru_RU"})[page.locale] || "hy_AM",
      ...(image && {images:[{url:image,alt:heroImage ? clean(hero.image.alt) : site.name}]})},
    ...(logo && {icons:{icon:{url:"/favicon.png?v="+encodeURIComponent(site.logoPath),type:"image/png",sizes:"64x64"}}}),
    ...(site.test && {"robots":{index:false,follow:false}}),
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
  const contact=(blocksOf(page,"contacts")[0] || blocksOf(page,"contact")[0])?.content || {};
  const map=blocksOf(page,"map")[0]?.content;
  const address=clean(contact.address) || clean(map?.address);
  const phone=contactLinks(contact).find(link=>link.kind==="call");
  const image=assetUrl(site.workspaceId,blocksOf(page,"hero")[0]?.content.image);
  const subtype=industries[site.industry];
  const logo=assetUrl(site.workspaceId,{path:site.logoPath});
  const openingHours=schemaOpeningHours(contact.hours);
  const graph=[{
    "@type":subtype ? ["LocalBusiness",subtype] : "LocalBusiness","@id":businessId,
    name:site.name,url:origin+"/",
    ...(verifiedText(address) && {address:{"@type":"PostalAddress",streetAddress:address}}),
    ...(phone && {telephone:phone.href.slice(4)}), ...(image && {image}),
    ...(logo && {logo}), ...(openingHours && {openingHours}),
  }];
  const questions=blocksOf(page,"faq").flatMap(block=>itemsOf(block.content))
    .filter(item=>verifiedText(item?.question) && verifiedText(item?.answer));
  if (questions.length) graph.push({"@type":"FAQPage","@id":canonical+"#faq",
    mainEntity:questions.map(item=>({"@type":"Question",name:item.question,
      acceptedAnswer:{"@type":"Answer",text:item.answer}}))});
  const services=blocksOf(page,"services").flatMap(block=>itemsOf(block.content))
    .map(item=>typeof item==="string"?{name:item}:item).filter(item=>verifiedText(item?.name));
  services.forEach((item,index)=>graph.push({"@type":"Service","@id":canonical+"#service-"+(index+1),
    name:item.name,provider:{"@id":businessId},url:canonical,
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
    return {type:"text/plain",body:"User-agent: *\n"+base+"\n\n"+ai+"\n\nSitemap: "+origin+"/sitemap.xml\n"};
  }
  if (file==="sitemap.xml") {
    const urls=[...new Set(site.pages.map(page=>canonicalUrl(site,page)))];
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
