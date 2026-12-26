import { spawnSync } from "node:child_process";
import { examplePayload } from "./example-content.mjs";

const examples=examplePayload();
const project=process.env.SUPABASE_PROJECT_REF;
const token=process.env.SUPABASE_ACCESS_TOKEN;
const endpoint=process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
const management=process.argv.includes("--management");

function post(url,headers,data) {
  // Pass credentials through curl's stdin config, never through command arguments or logs.
  const escaped=Object.entries(headers).map(([name,value])=>`header = ${JSON.stringify(name+": "+value)}`).join("\n");
  const config=escaped+"\n"+"header = \"Content-Type: application/json\"\n"+
    "data-binary = "+JSON.stringify(JSON.stringify(data))+"\n";
  const result=spawnSync("curl",["--silent","--show-error","--fail","--max-time","60","--config","-",url],{input:config,encoding:"utf8"});
  if (result.status!==0) throw new Error("Example seed request failed. Check project access and the migration.");
  return JSON.parse(result.stdout);
}

if (management) {
  if (!/^[a-z0-9]+$/.test(project || "") || !token) throw new Error("Supabase Management API configuration is missing.");
  const json=JSON.stringify(examples);
  if (json.includes("$examples$")) throw new Error("Unexpected SQL delimiter in example content.");
  const result=post(`https://api.supabase.com/v1/projects/${project}/database/query`,
    {Authorization:"Bearer "+token},{query:`select public.seed_live_examples($examples$${json}$examples$::jsonb) as count`});
  console.log(`Seeded ${result[0].count} live examples.`);
} else {
  if (!endpoint || !serviceKey) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  const result=post(new URL("/rest/v1/rpc/seed_live_examples",endpoint).href,
    {apikey:serviceKey,Authorization:"Bearer "+serviceKey},{examples});
  console.log(`Seeded ${result} live examples.`);
}
