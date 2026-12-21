import RouteShell from "../route-shell";
import c from "../copy.json";
import { marketingMetadata } from "../marketing-seo";

export const metadata=marketingMetadata("/examples","Կայքերի օրինակներ","Դիտեք փոքր բիզնեսների համար siteon.am-ի կայքերի օրինակները։");

export default function Examples() {
  return <RouteShell title={c.headings[6]} back="/#examples">
    <p>{c.examplesCopy.Subtitle}</p>
    <div className="grid three">{c.examples.map(([title, body], i) => <article className="card" key={title}>
      <h3>{title}</h3><p>{body}</p><a className="text-link" href={`/examples/${i + 1}`}>{c.examplesCopy["Card button"]}</a>
    </article>)}</div>
  </RouteShell>;
}
