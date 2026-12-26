import { readExamples } from "./examples/catalog";
import { marketingPaths,origin } from "./marketing-seo";

export const revalidate=60;

export default async function sitemap() {
  const examples=await readExamples();
  return [...marketingPaths,...examples.map(example=>example.href)].map(path=>({url:origin+path}));
}
