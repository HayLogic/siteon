import { marketingPaths,origin } from "./marketing-seo";

export default function sitemap() {
  return marketingPaths.map(path=>({url:origin+path}));
}
