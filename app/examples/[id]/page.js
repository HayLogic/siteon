import RouteShell from "../../route-shell";
import c from "../../copy.json";
import { marketingMetadata } from "../../marketing-seo";
import { findExample } from "../catalog";

export async function generateMetadata({params}) {
  const {id}=await params;
  const example=await findExample(id);
  return marketingMetadata(example.href,example.name,example.description);
}

export default async function Example({params}) {
  const {id}=await params;
  const example=await findExample(id);
  return <RouteShell title={example.name} back="/examples">
    <p>{example.description}</p>
    {example.industry==="beauty" && <div className="mini-hero"><strong>FORMA</strong></div>}
    <div className="grid three">{example.sections.map(section=><article className="card" key={section}><h3>{section}</h3></article>)}</div>
    <a className="text-link" href="/start">{c.cta["Primary button"]} →</a>
  </RouteShell>;
}
