import { cabinetWorkspace } from "../../../../../lib/cabinet";
import { records } from "../../../../../lib/admin-format";
import { sourceLabels } from "../../../../../lib/cabinet-crm";

function csv(value) {
  const text=String(value??"");
  const safe=/^[\s]*[=+@-]|^[\t\r\n]/.test(text)?"'"+text:text;
  return '"'+safe.replace(/"/g,'""')+'"';
}

export async function GET(request) {
  const {db,workspace}=await cabinetWorkspace(new URL(request.url).searchParams.get("workspace"));
  if (!workspace) return new Response(null,{status:404});
  const flags=records(await db.rpc("cabinet_crm_flags",{workspace:workspace.id}));
  if (!flags.crm_export) return new Response("Հասանելի է ավելի բարձր փաթեթով։",{status:403});
  const rows=[["Անուն","Հեռախոս","Էլ․ փոստ","Աղբյուր","Էջ","Ստեղծվել է"]];
  for(let start=0;;start+=500){
    const data=records(await db.from("leads").select("name,phone,email,source,page,created_at")
      .eq("workspace_id",workspace.id).order("id").range(start,start+499));
    rows.push(...data.map(l=>[l.name,l.phone,l.email,sourceLabels[l.source]||l.source,l.page,l.created_at]));
    if(data.length<500) break;
  }
  return new Response("\ufeff"+rows.map(row=>row.map(csv).join(",")).join("\r\n"),{headers:{
    "Content-Type":"text/csv; charset=utf-8","Content-Disposition":'attachment; filename="siteon-leads.csv"',"Cache-Control":"private, no-store",
  }});
}
