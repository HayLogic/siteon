"use client";

import { useState } from "react";
import { availability } from "./model";
import { saveCatalog } from "./actions";
import { uploadEditorPhoto } from "../editor/actions";
import { assetUrl } from "../tenant/content";

const productFields=[
  ["slug","Հղման անուն"],["name","Ապրանքի անուն"],["price","Գին"],["oldPrice","Նախկին գին"],
  ["short","Կարճ նկարագրություն"],["description","Ամբողջական նկարագրություն"],["category","Կատեգորիա"],
  ["sizes","Չափսեր"],["colors","Գույներ"],["status","Առկայություն"],["featured","Ընտրված"],
];
const tokens=value=>[...new Set(value.split(",").map(s=>s.trim()).filter(Boolean))];
const slugPattern=/^[a-z0-9][a-z0-9-]{0,69}$/;
const key=prefix=>prefix+"-"+crypto.randomUUID().slice(0,12);
const emptyProduct=()=>({slug:key("product"),name:"",price:"",oldPrice:"",short:"",description:"",category:"",
  sizes:[],colors:[],status:"available",featured:false,photos:[]});
const textFields={name:["Ապրանքի անուն",120],slug:["Հղման անուն",70],price:["Գին (֏)",9],oldPrice:["Նախկին գին (֏)",9]};

function check(products,categories,limit) {
  if (products.length>limit) return "Ապրանքների սահմանաչափը լրացել է։";
  if (categories.length>100 || new Set(categories.map(item=>item.slug)).size!==categories.length ||
    categories.some(item=>!item.name.trim() || item.name.length>100 || !slugPattern.test(item.slug))) return "Ստուգեք կատեգորիաների անուններն ու հղումները։";
  if (new Set(products.map(item=>item.slug)).size!==products.length) return "Ապրանքների հղումները պետք է տարբեր լինեն։";
  for (const [i,p] of products.entries()) {
    if (!p.name.trim() || p.name.length>120 || !slugPattern.test(p.slug) || ["category","cart","confirmation"].includes(p.slug) ||
      !/^\d{1,9}$/.test(p.price) || (p.oldPrice!=null && p.oldPrice!=="" && (!/^\d{1,9}$/.test(p.oldPrice) || Number(p.oldPrice)<=Number(p.price))) ||
      p.short.length>300 || p.description.length>3000 || !Object.hasOwn(availability,p.status) ||
      (p.category && !categories.some(c=>c.slug===p.category)) ||
      [p.colors,p.sizes].some(list=>list.length>20 || list.some(value=>value.length>50))) return "Ապրանք "+(i+1)+"․ ստուգեք անունը, հղումը, գինը, կատեգորիան և տարբերակները։";
  }
  return "";
}

export default function CatalogEditor({scope,site,workspace,catalog,limit}) {
  const [products,setProducts]=useState(()=> (catalog?.products || []).map(product=>({
    ...product,short:product.short ?? "",description:product.description ?? "",category:product.category ?? "",
  })));
  const [categories,setCategories]=useState(catalog?.categories || []);
  const [revision,setRevision]=useState(catalog?.revision || 0);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [imported,setImported]=useState(null);
  const [expanded,setExpanded]=useState(-1);
  const [importKey,setImportKey]=useState(0);
  const edit=(index,changes)=>setProducts(list=>list.map((item,i)=>i===index?{...item,...changes}:item));
  function category(index,changes) {
    const previous=categories[index].slug;
    if (typeof changes.slug==="string") {
      setProducts(list=>list.map(item=>item.category===previous?{...item,category:changes.slug}:item));
    }
    setCategories(list=>list.map((item,i)=>i===index?{...item,...changes}:item));
  }
  async function save() {
    const next=products.map(item=>({...item,name:item.name.trim(),slug:item.slug.trim()}));
    const groups=categories.map(item=>({...item,name:item.name.trim()}));
    const error=check(next,groups,limit);
    if (error) {setMessage(error);return;}
    setBusy(true);
    try {
      const result=await saveCatalog(scope,site,revision,next,groups);
      if (result.error) setMessage(({stale:"Տվյալները փոխվել են։ Թարմացրեք էջը։",limit:"Ապրանքների սահմանաչափը լրացել է։"})[result.error] ||
        "Չհաջողվեց պահպանել։ Ստուգեք ապրանքների տվյալները։");
      else {setRevision(result.revision);setProducts(next);setCategories(groups);setMessage("Ապրանքացանկը պահպանված է։");}
    } finally {setBusy(false);}
  }
  async function upload(index,files) {
    setBusy(true);setMessage("");
    const photos=[...products[index].photos];
    try {
      for (const file of Array.from(files).slice(0,5-photos.length)) {
        const data=new FormData();
        data.set("image",file);
        const {image,error}=await uploadEditorPhoto(scope,site,data);
        if (error) {setMessage("Չհաջողվեց վերբեռնել լուսանկարը։");break;}
        photos.push(image);
      }
      edit(index,{photos});
    } finally {setBusy(false);}
  }
  async function download() {
    const {default:write}=await import("write-excel-file/browser");
    const body=products.map(product=>productFields.map(([field])=>{
      const value=product[field];
      return Array.isArray(value)?value.join(", "):field==="featured"?(value?"Այո":"Ոչ"):field==="status"?availability[value]:String(value ?? "");
    }));
    await write([{sheet:"Ապրանքներ",data:[productFields.map(([,label])=>label),...body]},
      {sheet:"Կատեգորիաներ",data:[["Հղման անուն","Անուն"],...categories.map(c=>[c.slug,c.name])]}]).toFile("siteon-shop.xlsx");
  }
  async function read(file) {
    if (!file) return;
    setImported(null);setMessage("");setBusy(true);
    try {
      if (!file.size || file.size>2*1024*1024 || !/\.xlsx$/i.test(file.name)) throw new Error();
      const {default:readExcel}=await import("read-excel-file/browser");
      const sheets=await readExcel(file);
      const rows=sheets.find(s=>s.sheet==="Ապրանքներ")?.data;
      const catRows=sheets.find(s=>s.sheet==="Կատեգորիաներ")?.data;
      if (!rows || !catRows || productFields.some(([,title],index)=>rows[0]?.[index]!==title)) throw new Error();
      const nextCategories=catRows.slice(1).filter(row=>row.some(v=>v!=null)).map(row=>({slug:String(row[0]??""),name:String(row[1]??"")}));
      const nextProducts=rows.slice(1).filter(row=>row.some(v=>v!=null)).map(row=>{
        const product=Object.fromEntries(productFields.map(([field],i)=>[field,String(row[i]??"").trim()]));
        const status=Object.entries(availability).find(([,label])=>label===product.status)?.[0] || product.status;
        return {...product,status,sizes:tokens(product.sizes),colors:tokens(product.colors),featured:product.featured==="Այո",
          photos:products.find(p=>p.slug===product.slug)?.photos || []};
      });
      const error=check(nextProducts,nextCategories,limit);
      if (error) setMessage(error);
      else setImported({products:nextProducts,categories:nextCategories});
    } catch {setMessage("Չհաջողվեց կարդալ Excel ֆայլը։ Օգտագործեք ներբեռնված ձևաչափը։");}
    finally {setBusy(false);}
  }
  return <section className="card admin-versions" id="catalog">
    <h2>Ապրանքացանկ</h2>
    <p>{products.length} / {limit} ապրանք։ Պահպանված ապրանքները ցուցադրվում են հրապարակված խանութում։</p>
    <fieldset disabled={busy} className="cabinet-form">
      <h3>Կատեգորիաներ</h3>
      {categories.map((item,index)=><div className="cabinet-form" key={index}>
        <label>Կատեգորիայի անուն<input value={item.name} maxLength={100} onChange={e=>category(index,{name:e.target.value})}/></label>
        <label>Կատեգորիայի հղման անուն<input value={item.slug} maxLength={70} onChange={e=>category(index,{slug:e.target.value})}/></label>
        <button type="button" className="button secondary" onClick={()=>{
          setProducts(list=>list.map(p=>p.category===item.slug?{...p,category:""}:p));
          setCategories(list=>list.filter((_,i)=>i!==index));
        }}>Հեռացնել կատեգորիան</button>
      </div>)}
      <button type="button" className="button secondary" disabled={categories.length>=100}
        onClick={()=>setCategories(list=>[...list,{slug:key("category"),name:""}])}>Ավելացնել կատեգորիա</button>
      <h3>Ապրանքներ</h3>
      {products.map((product,i)=><details key={i} open={i===expanded?true:undefined}>
        <summary>{product.name || "Նոր ապրանք"}</summary>
        <div className="cabinet-form">
          {Object.entries(textFields).map(([field,[label,max]])=><label key={field}>{label}<input value={product[field] ?? ""}
            maxLength={max} inputMode={field==="price" || field==="oldPrice"?"numeric":undefined}
            onChange={e=>edit(i,{[field]:e.target.value})}/></label>)}
          <label>Կարճ նկարագրություն<textarea value={product.short} maxLength={300} onChange={e=>edit(i,{short:e.target.value})}/></label>
          <label>Ամբողջական նկարագրություն<textarea value={product.description} maxLength={3000} onChange={e=>edit(i,{description:e.target.value})}/></label>
          <label>Կատեգորիա<select value={product.category} onChange={e=>edit(i,{category:e.target.value})}>
            <option value="">Առանց կատեգորիայի</option>{categories.map(c=><option key={c.slug} value={c.slug}>{c.name || c.slug}</option>)}
          </select></label>
          <label>Առկայություն<select value={product.status} onChange={e=>edit(i,{status:e.target.value})}>
            {Object.entries(availability).map(([value,label])=><option key={value} value={value}>{label}</option>)}
          </select></label>
          {[["sizes","Չափսեր"],["colors","Գույներ"]].map(([field,label])=><label key={field}>{label}՝ ստորակետերով
            <input key={`${revision}:${importKey}:${product.slug}:${field}`} defaultValue={product[field].join(", ")} maxLength={1050} onChange={e=>edit(i,{[field]:tokens(e.target.value)})}/></label>)}
          <label><input type="checkbox" checked={product.featured} onChange={e=>edit(i,{featured:e.target.checked})}/> Ընտրված ապրանք</label>
          <label>Լուսանկարներ (մինչև 5)<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple
            disabled={product.photos.length>=5} onChange={e=>{void upload(i,e.target.files);}}/></label>
          {product.photos.map((photo,index)=><div key={photo.path}>
            {/* Upload preview uses the stored original. Public pages use responsive Next Image. */}
            <img src={assetUrl(workspace,photo)} width={96} height={72} alt={photo.alt || product.name}/>
            <label>Լուսանկարի նկարագրություն<input maxLength={150} value={photo.alt}
              onChange={e=>edit(i,{photos:product.photos.map((pic,n)=>n===index?{...pic,alt:e.target.value}:pic)})}/></label>
            <button type="button" className="button secondary" onClick={()=>edit(i,{photos:product.photos.filter((_,n)=>n!==index)})}>Հեռացնել լուսանկարը</button>
          </div>)}
          <button type="button" className="button secondary" onClick={()=>setProducts(list=>list.filter((_,index)=>index!==i))}>Հեռացնել ապրանքը</button>
        </div>
      </details>)}
      <button type="button" className="button secondary" disabled={products.length>=limit}
        onClick={()=>{setExpanded(products.length);setProducts(list=>[...list,emptyProduct()]);}}>Ավելացնել ապրանք</button>
      <button type="button" className="button secondary" onClick={()=>download().catch(()=>setMessage("Ներբեռնումը չհաջողվեց։"))}>Արտահանել Excel</button>
      <label>Ներմուծել Excel<input type="file" accept=".xlsx" onChange={event=>{
        const file=event.target.files[0];event.target.value="";void read(file);
      }}/></label>
      <p>Excel ֆայլում լուսանկարներ չեն լրացվում։ Նույն հղման անունով ապրանքների լուսանկարները պահպանվում են։</p>
      {imported && <div><p>Excel ֆայլը կփոխարինի խմբագրվող ցանկը՝ {imported.products.length} ապրանք, {imported.categories.length} կատեգորիա։</p>
        <button type="button" className="button secondary" onClick={()=>{
          setProducts(imported.products);setCategories(imported.categories);setImported(null);setExpanded(-1);setImportKey(key=>key+1);
        }}>Կիրառել ցանկում</button>
        <button type="button" className="button secondary" onClick={()=>setImported(null)}>Չեղարկել</button></div>}
      <button type="button" className="button primary" onClick={save}>Պահպանել ապրանքացանկը</button>
    </fieldset>
    {message && <p role="status">{message}</p>}
  </section>;
}
