import { notFound } from "next/navigation";
import RouteShell from "../../route-shell";
import c from "../../copy.json";
import { marketingMetadata } from "../../marketing-seo";

const blocks = [
  ["Վարսահարդարում", "Մատնահարդարում", "Դիմահարդարում"],
  ["Խորհրդատվություն", "Ատամների մաքրում", "Ատամների վերականգնում"],
  ["Նախուտեստներ", "Հիմնական ուտեստներ", "Աղանդեր"],
  ["Ախտորոշում", "Յուղի փոխում", "Արգելակների սպասարկում"],
  ["Լեզուներ", "Մաթեմատիկա", "Ծրագրավորում"],
];

export const dynamicParams = false;

export function generateStaticParams() {
  return c.examples.map((_, index) => ({ id: String(index + 1) }));
}

export async function generateMetadata({params}) {
  const {id}=await params;
  const example=c.examples[Number(id)-1];
  return example?marketingMetadata("/examples/"+id,...example):{};
}

export default async function Example({ params }) {
  const { id } = await params;
  const index = Number(id) - 1;
  const example = c.examples[index];
  if (!example) notFound();
  const [title, body] = example;

  return <RouteShell title={title} back="/examples">
    <p>{body}</p>
    {index === 0 && <div className="mini-hero"><strong>FORMA</strong></div>}
    <div className="grid three">{blocks[index].map(block => <article className="card" key={block}><h3>{block}</h3></article>)}</div>
    <a className="text-link" href="/start">{c.cta["Primary button"]} →</a>
  </RouteShell>;
}
