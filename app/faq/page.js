import RouteShell from "../route-shell";
import c from "../copy.json";
import { marketingMetadata,faqSchema,MarketingSchema } from "../marketing-seo";

export const metadata=marketingMetadata("/faq","Հաճախ տրվող հարցեր","Պատասխաններ siteon.am-ի, գնագոյացման և կայքի կառավարման մասին։");

export default function FAQ() {
  return <RouteShell title={c.headings[9]} back="/#faq">
    <MarketingSchema graph={[faqSchema]}/>
    <div className="faqs">{c.faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
  </RouteShell>;
}
