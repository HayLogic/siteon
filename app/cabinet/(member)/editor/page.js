import { notFound } from "next/navigation";
import { cabinetUrl,cabinetWorkspace } from "../../../../lib/cabinet";
import { records } from "../../../../lib/admin-format";
import { editSite } from "./actions";

const types={
  hero:["Վերնամաս","title","text","cta","image"], about:["Մեր մասին","title","text","image"],
  services:["Ծառայություններ","title","text","items"], gallery:["Լուսանկարներ","title","items"],
  faq:["Հարցեր","title","items"], map:["Քարտեզ","title","address"], booking:["Ամրագրում","title","text"],
  contacts:["Կապ","title","text","phone","email","address","hours","whatsapp","viber","telegram"],
  footer:["Ստորագիր","text"],
};
types.contact=types.contacts;
const labels={title:"Վերնագիր",text:"Տեքստ",cta:"Կոճակի տեքստ",items:"Ցանկ (JSON)",phone:"Հեռախոս",email:"Էլ․ փոստ",
  address:"Հասցե",hours:"Աշխատանքային ժամեր",whatsapp:"WhatsApp",viber:"Viber",telegram:"Telegram"};

export default async function Editor({searchParams}) {
  const q=await searchParams;
  const {db,role,workspace}=await cabinetWorkspace(q.workspace);
  if (!workspace || role!=="owner") notFound();
  const sites=records(await db.from("sites").select("id,name,status").eq("workspace_id",workspace.id).order("name"));
  const site=q.site?sites.find(s=>s.id===q.site):sites[0];
  if (!site && q.site) notFound();
  if (!site) return <p>Խմբագրման համար կայք դեռ չկա։</p>;
  const [pages,remaining]=(await Promise.all([
    db.from("pages").select("id,title,revision,blocks").eq("site_id",site.id).order("order"),
    db.rpc("cabinet_request_quota",{tenant:site.id}),
  ])).map(records);
  const messages={saved:"Փոփոխությունը պահպանված է։",error:"Չհաջողվեց պահպանել փոփոխությունը։",
    stale:"Սևագիրը փոխվել է։ Թարմացրեք էջը և կրկին փորձեք։",limit:"Այս ամսվա սահմանաչափը սպառվել է։"};
  const action=editSite.bind(null,workspace.id,site.id);
  return <>
    <a className="text-link" href={cabinetUrl("",workspace.id,site.id)}>← Կաբինետ</a>
    <h1>Խմբագրել կայքը</h1>
    <nav className="cabinet-links" aria-label="Կայքեր">{sites.map(s=><a className="button secondary" key={s.id} href={cabinetUrl("/editor",workspace.id,s.id)}>{s.name}</a>)}</nav>
    {Object.hasOwn(messages,q.status) && <p role={q.status==="saved"?"status":"alert"}>{messages[q.status]}</p>}
    <div className="cabinet-stack">{pages.map(page=><section className="card" key={page.id}>
      <h2>{page.title}</h2>
      {page.blocks.filter(b=>types[b.type]).map(b=>{
        const [title,...fields]=types[b.type];
        const photo=fields.includes("image") || b.type==="gallery";
        return <details key={b.id}><summary>{title}</summary><form className="cabinet-form" action={action.bind(null,"save")}>
          <input type="hidden" name="draft" value={page.id}/><input type="hidden" name="revision" value={page.revision}/><input type="hidden" name="block" value={b.id}/>
          {fields.filter(field=>field!=="image").map(field=>{
            const name="content_"+field;
            const value=b.content[field];
            return <label key={field}>{labels[field]}
              {field==="items" || field==="text"?<textarea name={name} rows={3} maxLength={30000} defaultValue={field==="items"?JSON.stringify(value||[],null,2):value||""}/>:
                ["whatsapp","viber"].includes(field)?<select name={name} defaultValue={String(value===true)}><option value="false">Անջատված</option><option value="true">Միացված</option></select>:
                  <input name={name} defaultValue={value||""} maxLength={1000}/>}
            </label>;
          })}
          {photo && <><label>Լուսանկար (մինչև 800 ԿԲ)<input type="file" name="photo" accept="image/png,image/jpeg,image/webp,image/avif"/></label>
            <label>Լուսանկարի նկարագրություն<input name="photo_alt" maxLength={160}/></label>
            {b.type==="gallery" && <input type="hidden" name="gallery" value="yes"/>}</>}
          <button className="button secondary">Պահպանել սևագիրը</button>
        </form></details>;
      })}
    </section>)}</div>
    <form className="cabinet-form" action={action.bind(null,"publish")}><button className="button primary" disabled={site.status==="suspended"}>Հրապարակել</button></form>
    <section className="card cabinet-spaced"><h2>Փոփոխության հարցում</h2><p>Այս ամիս մնացել է {remaining} հարցում։</p>
      <form className="cabinet-form" action={action.bind(null,"request")}><label>Նկարագրեք փոփոխությունը<textarea name="message" required maxLength={2000}/></label>
        <button className="button secondary" disabled={!remaining}>Ուղարկել հարցումը</button></form>
    </section>
  </>;
}
