import RouteShell from "../route-shell";
import c from "../copy.json";

export default function FAQ() {
  return <RouteShell title={c.headings[9]} back="/#faq">
    <div className="faqs">{c.faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
  </RouteShell>;
}
