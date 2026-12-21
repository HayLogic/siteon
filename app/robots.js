import { origin } from "./marketing-seo";

export default function robots() {
  return {
    rules:[
      {userAgent:"*",allow:"/",disallow:["/admin","/cabinet","/start/confirm","/api/"]},
      {userAgent:["GPTBot","ClaudeBot","PerplexityBot","Google-Extended"],allow:"/",
        disallow:["/admin","/cabinet","/start/confirm","/api/"]},
    ],
    sitemap:origin+"/sitemap.xml",
  };
}
