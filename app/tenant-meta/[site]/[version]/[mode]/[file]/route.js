import { readPublished } from "../../../../../../lib/tenant/published";
import { siteSeoFile } from "../../../../../../lib/tenant/seo";

export async function GET(_, {params}) {
  const {site,version,mode,file}=await params;
  const published=await readPublished(site,version);
  const document=published && siteSeoFile(file,{...published,test:published.test && mode[2]!=="1"},mode[1]==="1");
  if (!document) return new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});
  return new Response(document.body,{headers:{"Content-Type":document.type+"; charset=utf-8",
    "Cache-Control":"public, max-age=0, must-revalidate"}});
}
