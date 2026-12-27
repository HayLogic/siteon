import { indexNowKey } from "../../../../../../lib/tenant/indexnow";
import sharp from "sharp";
import { assetUrl } from "../../../../../../lib/tenant/content";
import { readPublished,readPublicShop,readPublishedLanguages } from "../../../../../../lib/tenant/published";
import { siteSeoFile } from "../../../../../../lib/tenant/seo";

const missing=()=>new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});

async function favicon(site) {
  const src=assetUrl(site.workspaceId,{path:site.logoPath});
  if (!src) return missing();
  try {
    const response=await fetch(src,{signal:AbortSignal.timeout(5000),redirect:"error"});
    if (!response.ok) return missing();
    const bytes=await sharp(Buffer.from(await response.arrayBuffer()),{limitInputPixels:20000000})
      .resize(64,64,{fit:"contain",background:{r:0,g:0,b:0,alpha:0}}).png().toBuffer();
    return new Response(new Uint8Array(bytes),{headers:{
      "Content-Type":"image/png","Cache-Control":"public, max-age=0, must-revalidate",
    }});
  } catch {return missing();}
}

export async function GET(_, {params}) {
  const {site,version,mode,file}=await params;
  const published=await readPublished(site,version);
  if (published?.example && ["llms.txt","sitemap.xml"].includes(file)) return missing();
  if (published?.industry==="shop" && ["sitemap.xml","llms.txt"].includes(file)) published.shop=await readPublicShop(site,version);
  if (/^[a-f0-9]{64}\.txt$/.test(file)) {
    const key=indexNowKey(site);
    return published && !published.example && !published.test && key && file===key+".txt"
      ? new Response(key,{headers:{"Content-Type":"text/plain; charset=utf-8","Cache-Control":"no-store"}})
      : missing();
  }
  if (file==="favicon.png" && published) return favicon(published);
  if (published && ["llms.txt","sitemap.xml"].includes(file)) published.languages=await readPublishedLanguages(site);
  const document=published && siteSeoFile(file,{...published,
    test:published.example || published.test && (file==="llms.txt" || mode[2]!=="1")},mode[1]==="1");
  if (!document) return missing();
  return new Response(document.body,{headers:{"Content-Type":document.type+"; charset=utf-8",
    "Cache-Control":"public, max-age=0, must-revalidate"}});
}
