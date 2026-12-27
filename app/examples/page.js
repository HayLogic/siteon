import { ExampleCard } from "./cards";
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
    <div className="grid three">{examples.map(example=><ExampleCard key={example.id} example={example}/>)}</div>
  </RouteShell>;
}
