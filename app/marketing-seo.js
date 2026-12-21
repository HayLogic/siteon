import copy from "./copy.json";

export const origin="https://siteon.am";
const organization=origin+"/#organization";
const website=origin+"/#website";
const image={url:"/siteon-og.png",width:1200,height:630,alt:"siteon.am · HAYLOGIC LINE"};
export const homeDescription="Պատրաստում ենք ձեր կայքը 2 օրում, միացնում ենք Google-ին ու Google Maps-ին և հավաքում ենք հայտերը մեկ տեղում։";

export function marketingMetadata(path,title,description) {
  return {title,description,alternates:{canonical:path},openGraph:{
    type:"website",url:path,siteName:"siteon.am",locale:"hy_AM",title,description,images:[image],
  }};
}

export const marketingPaths=["/","/start","/faq","/examples","/terms","/privacy","/contact",
  ...copy.examples.map((_,i)=>"/examples/"+(i+1))];

export const faqSchema={"@type":"FAQPage","@id":origin+"/faq#faq",url:origin+"/faq",
  mainEntity:copy.faq.map(([name,text])=>({"@type":"Question",name,acceptedAnswer:{"@type":"Answer",text}}))};

export const homepageSchema=[
  {"@type":"Organization","@id":organization,name:"HAYLOGIC LINE",alternateName:"siteon.am",url:origin},
  {"@type":"WebSite","@id":website,name:"siteon.am",url:origin,inLanguage:"hy",publisher:{"@id":organization}},
  {"@type":"Service","@id":origin+"/#website-service",name:"Վեբկայքեր փոքր բիզնեսի համար",
    description:"Կայքի պատրաստումն անվճար է։ Ամսական սպասարկումը՝ 5,000 դրամ, 12 ամսվա պայմանագրով։",
    provider:{"@id":organization},areaServed:{"@type":"Country",name:"Armenia"},
    offers:{"@type":"Offer",name:copy.offer.title,url:origin+"/start",price:5000,priceCurrency:"AMD",
      description:"Կայքի անվճար պատրաստում։ Ամսական սպասարկում։",
      priceSpecification:{"@type":"UnitPriceSpecification",price:5000,priceCurrency:"AMD",unitCode:"MON",billingDuration:"P12M"}}},
];

export function MarketingSchema({graph}) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify({
    "@context":"https://schema.org","@graph":graph,
  }).replace(/</g,"\\u003c")}}/>;
}
