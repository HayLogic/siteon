import { readExamples } from "./catalog";
import RouteShell from "../route-shell";
import c from "../copy.json";
import { marketingMetadata } from "../marketing-seo";

export const revalidate=60;

export const metadata=marketingMetadata("/examples","Կայքերի օրինակներ","Դիտեք փոքր բիզնեսների համար siteon.am-ի կայքերի օրինակները։");

export default async function Examples() {
  const examples=await readExamples();
  return <RouteShell title={c.headings[6]} back="/#examples">
    <p>{c.examplesCopy.Subtitle}</p>
    <div className="grid three">{examples.map(({industry,name,description,href}) => <article className="card" key={industry}>
      <h3>{name}</h3><p>{description}</p><a className="text-link" href={href}>{c.examplesCopy["Card button"]}</a>
    </article>)}</div>
  </RouteShell>;
}
