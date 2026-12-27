import { headers } from "next/headers";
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

export const metadata = {
  metadataBase: new URL("https://siteon.am"),
  title: "siteon.am — Վեբկայքեր փոքր բիզնեսի համար",
  description: "Պատրաստում ենք ձեր կայքը 2 օրում, միացնում ենք Google-ին ու Google Maps-ին և հավաքում ենք հայտերը մեկ տեղում։",
};

export default async function Layout({ children }) {
  const ga=/^G-[A-Z0-9]+$/.test(process.env.NEXT_PUBLIC_GA4_ID ?? "")?process.env.NEXT_PUBLIC_GA4_ID:null;
  const meta=/^\d+$/.test(process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "")?process.env.NEXT_PUBLIC_META_PIXEL_ID:null;
  const locale=localeOf((await headers()).get("x-siteon-tenant-language"));
  return <html lang={locale}><body>{children}<FormFeedback/><MarketingAttribution/>
    {(ga || meta) && <MarketingAnalytics ga={ga} meta={meta} locale={locale}/>}
  </body></html>;
}
