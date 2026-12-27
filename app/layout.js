import { headers } from "next/headers";
import { classifyHost } from "../lib/tenant/host";
import { localeOf } from "../lib/tenant/languages";
import "@fontsource-variable/manrope";
import "@fontsource/noto-sans-armenian/400.css";
import "@fontsource/noto-sans-armenian/500.css";
import "@fontsource/noto-sans-armenian/600.css";
import "@fontsource/noto-sans-armenian/700.css";
import "@fontsource/noto-sans-armenian/800.css";
import "./style.css";
import { FormFeedback } from "../lib/forms/feedback";
import MarketingAnalytics from "./marketing-analytics";
import { MarketingAttribution } from "./marketing-attribution";

const baseMetadata = {
  metadataBase: new URL("https://siteon.am"),
  title: "siteon.am — Վեբկայքեր փոքր բիզնեսի համար",
  description: "Պատրաստում ենք ձեր կայքը 2 օրում, միացնում ենք Google-ին ու Google Maps-ին և հավաքում ենք հայտերը մեկ տեղում։",
};

export async function generateMetadata() {
  const requestHeaders=await headers();
  const host=classifyHost(requestHeaders.get("host"),process.env.SITEON_LOCAL_HOSTS==="1" || process.env.NODE_ENV==="development");
  if (host?.kind==="tenant") return baseMetadata;
  return {...baseMetadata,manifest:"/brand/siteon.webmanifest",icons:{
    icon:[
      {url:"/brand/favicon.ico",sizes:"any"},
      {url:"/brand/favicon.svg",type:"image/svg+xml"},
      {url:"/brand/favicon-32.png",sizes:"32x32",type:"image/png"},
      {url:"/brand/favicon-16.png",sizes:"16x16",type:"image/png"},
    ],
    apple:{url:"/brand/apple-touch-icon.png",sizes:"180x180"},
  },openGraph:{images:[{url:"/siteon-og.png",width:1200,height:630,alt:"siteon.am"}]}};
}

export default async function Layout({ children }) {
  const ga=/^G-[A-Z0-9]+$/.test(process.env.NEXT_PUBLIC_GA4_ID ?? "")?process.env.NEXT_PUBLIC_GA4_ID:null;
  const meta=/^\d+$/.test(process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "")?process.env.NEXT_PUBLIC_META_PIXEL_ID:null;
  const locale=localeOf((await headers()).get("x-siteon-tenant-language"));
  return <html lang={locale}><body>{children}<FormFeedback/><MarketingAttribution/>
    {(ga || meta) && <MarketingAnalytics ga={ga} meta={meta} locale={locale}/>}
  </body></html>;
}
