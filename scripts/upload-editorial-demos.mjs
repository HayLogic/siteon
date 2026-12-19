import { readdir,readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

const workspace="10000000-0000-4000-8000-000000000002";
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("Set the demo database URL and service role key");
const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const {data,error}=await db.from("workspaces").select("is_test").eq("id",workspace).single();
if (error || data?.is_test!==true) throw new Error("The editorial demo workspace must be marked as test data");

const industry=process.argv[2];
const source=new URL("../assets/editorial/",import.meta.url);
for (const folder of await readdir(source,{withFileTypes:true})) {
  if (!folder.isDirectory() || (industry && industry!==folder.name)) continue;
  const directory=new URL(folder.name+"/",source);
  for (const file of await readdir(directory)) {
    if (!file.endsWith(".webp")) continue;
    const bytes=await readFile(new URL(file,directory));
    const {error}=await db.storage.from("tenant-public").upload(
      `${workspace}/editorial/${folder.name}/${file}`,bytes,
      {contentType:"image/webp",cacheControl:"86400",upsert:true},
    );
    if (error) throw new Error("Could not upload "+folder.name+"/"+file,{cause:error});
    console.log("Uploaded "+folder.name+"/"+file);
  }
}
