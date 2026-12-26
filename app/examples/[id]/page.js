import RouteShell from "../../route-shell";
import { ExampleCard } from "../cards";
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
    <ExampleCard example={example} detail/>
  </RouteShell>;
}
