"use client";
import { clearFormErrors,showFormErrors } from "../forms/feedback";
import { FormLegend,FieldMark } from "../forms/labels";

import { useRef,useState } from "react";
import { availability } from "./model";
import { saveCatalog } from "./actions";
import { uploadEditorPhoto } from "../editor/actions";
import { assetUrl } from "../tenant/content";
import { editorPhotoTypes } from "../editor/image-formats";
import { matchProductPhotos,productPhotoLimit } from "./product-photo-matching";

const photoReasons={
  format:"Չաջակցվող ձևաչափ։",
  size:"Դատարկ ֆայլ է կամ չափը գերազանցում է 3.5 ՄԲ-ը։",
  missing:"Ֆայլի անունին համապատասխան ապրանք չկա։",
  ambiguous:"Մի քանի ապրանք ունի նույն հղման անունը։",
  duplicate:"Այս հերթական համարով ֆայլ արդեն ընտրված է։",
  limit:"Ապրանքի 5 լուսանկարի սահմանաչափը լրացել է։",
  upload:"Վերբեռնումը չհաջողվեց։",
};

async function uploadPhoto(scope,site,file) {
  const data=new FormData();
  data.set("image",file);
  return uploadEditorPhoto(scope,site,data);
}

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
  if (products.length>limit) return {message:"Ապրանքների սահմանաչափը լրացել է։"};
  if (categories.length>100) return {message:"Կատեգորիաների սահմանաչափը լրացել է։"};
  const errors={};
  const slugs=new Set();
  for (const [i,category] of categories.entries()) {
    if (!category.name.trim() || category.name.length>100) errors[`category.${i}.name`]="Մուտքագրեք անունը՝ մինչև 100 նիշ։";
    if (!slugPattern.test(category.slug)) errors[`category.${i}.slug`]="Օգտագործեք փոքրատառ լատինատառ, թիվ կամ գծիկ։";
    else if (slugs.has(category.slug)) errors[`category.${i}.slug`]="Այս հղումն արդեն օգտագործվում է։";
    slugs.add(category.slug);
  }
  const productSlugs=new Set();
  for (const [i,p] of products.entries()) {
    const mark=(field,message)=>{errors[`product.${i}.${field}`]=message;};
    if (!p.name.trim() || p.name.length>120) mark("name","Մուտքագրեք անունը՝ մինչև 120 նիշ։");
    if (!slugPattern.test(p.slug) || ["category","cart","confirmation"].includes(p.slug)) mark("slug","Ընտրեք թույլատրելի հղում՝ փոքրատառ լատինատառ, թվեր կամ գծիկ։");
    else if (productSlugs.has(p.slug)) mark("slug","Այս հղումն արդեն օգտագործվում է։");
    productSlugs.add(p.slug);
    if (!/^\d{1,9}$/.test(p.price)) mark("price","Գինը գրեք ամբողջ թվով՝ մինչև 9 թվանշան։");
    if (p.oldPrice!=null && p.oldPrice!=="" && (!/^\d{1,9}$/.test(p.oldPrice) || Number(p.oldPrice)<=Number(p.price))) mark("oldPrice","Նախկին գինը պետք է լինի ամբողջ թիվ և մեծ լինի ընթացիկ գնից։");
    if (p.short.length>300) mark("short","Օգտագործեք մինչև 300 նիշ։");
    if (p.description.length>3000) mark("description","Օգտագործեք մինչև 3000 նիշ։");
    if (!Object.hasOwn(availability,p.status)) mark("status","Ընտրեք առկայության կարգավիճակը։");
    if (p.category && !slugs.has(p.category)) mark("category","Ընտրեք գոյություն ունեցող կատեգորիա։");
    for (const field of ["colors","sizes"]) if (p[field].length>20 || p[field].some(value=>value.length>50)) mark(field,"Մուտքագրեք մինչև 20 տարբերակ՝ յուրաքանչյուրը մինչև 50 նիշ։");
  }
  return Object.keys(errors).length?{errors}:null;
}

export default function CatalogEditor({scope,site,workspace,catalog,limit}) {
  const catalogSection=useRef(null);
  const [products,setProducts]=useState(()=> (catalog?.products || []).map(product=>({
    ...product,short:product.short ?? "",description:product.description ?? "",category:product.category ?? "",
  })));
  const [categories,setCategories]=useState(catalog?.categories || []);
  const [revision,setRevision]=useState(catalog?.revision || 0);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [photoFiles,setPhotoFiles]=useState([]);
  const [photoFailures,setPhotoFailures]=useState([]);
  const photoPreview=photoFiles.length?matchProductPhotos(photoFiles,products):null;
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
    clearFormErrors(catalogSection.current);
    const issue=check(next,groups,limit);
    if (issue) {
      setMessage(issue.message || "");
      if (issue.errors) showFormErrors(catalogSection.current,issue.errors);
      return;
    }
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
      for (const file of Array.from(files).slice(0,productPhotoLimit-photos.length)) {
        const {image,error}=await uploadPhoto(scope,site,file);
        if (error) {
          showFormErrors(catalogSection.current,{[`product.${index}.photos`]:"Չհաջողվեց վերբեռնել լուսանկարը։ Ստուգեք չափը և ձևաչափը։"});
          break;
        }
        photos.push(image);
      }
      edit(index,{photos});
    } finally {setBusy(false);}
  }
  async function applyPhotoBatch() {
    if (!photoPreview?.matched.length) return;
    setBusy(true);
    setMessage("");
    const failures=[];
    let added=0;
    try {
      for (const {index,product,files} of photoPreview.matched) {
        const photos=[...product.photos];
        for (const file of files) {
          try {
            const {image}=await uploadPhoto(scope,site,file);
            if (image) {photos.push(image);added++;}
            else failures.push({file,reason:"upload"});
          } catch {
            failures.push({file,reason:"upload"});
          }
        }
        edit(index,{photos});
      }
      setPhotoFailures([...photoPreview.unmatched,...failures]);
      setPhotoFiles([]);
      setMessage(added?`Ավելացվել է ${added} լուսանկար։ Փոփոխությունը գրանցելու համար պահպանեք ապրանքացանկը։`:"Լուսանկարներ չեն ավելացվել։");
    } finally {
      setBusy(false);
    }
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
      const issue=check(nextProducts,nextCategories,limit);
      if (issue) {
        const [key,message]=Object.entries(issue.errors || {})[0] || [];
        setMessage(issue.message || (key.startsWith("category")?"Կատեգորիաներ":"Ապրանքներ")+" · Տող "+(Number(key.split(".")[1])+2)+"․ "+message);
      }
      else setImported({products:nextProducts,categories:nextCategories});
    } catch {setMessage("Չհաջողվեց կարդալ Excel ֆայլը։ Օգտագործեք ներբեռնված ձևաչափը։");}
    finally {setBusy(false);}
  }
  return <section ref={catalogSection} className="card admin-versions" id="catalog">
    <h2>Ապրանքացանկ</h2>
    <p>{products.length} / {limit} ապրանք։ Պահպանված ապրանքները ցուցադրվում են հրապարակված խանութում։</p>
    <fieldset disabled={busy} className="cabinet-form"><FormLegend/>
      <h3>Կատեգորիաներ</h3>
      {categories.map((item,index)=><div className="cabinet-form" key={index}>
        <label><span className="field-caption">Կատեգորիայի անուն<FieldMark required/></span><input name={`category.${index}.name`} required value={item.name} maxLength={100} onChange={e=>category(index,{name:e.target.value})}/></label>
        <label><span className="field-caption">Կատեգորիայի հղման անուն<FieldMark required/></span><input name={`category.${index}.slug`} required value={item.slug} maxLength={70} onChange={e=>category(index,{slug:e.target.value})}/></label>
        <button type="button" className="button secondary" onClick={()=>{
          setProducts(list=>list.map(p=>p.category===item.slug?{...p,category:""}:p));
          setCategories(list=>list.filter((_,i)=>i!==index));
        }}>Հեռացնել կատեգորիան</button>
      </div>)}
      <button type="button" className="button secondary" disabled={categories.length>=100}
        onClick={()=>setCategories(list=>[...list,{slug:key("category"),name:""}])}>Ավելացնել կատեգորիա</button>
      <h3>Ապրանքներ</h3>
      {products.length===0 && <p>Ապրանքացանկը դատարկ է։ Ավելացրեք ապրանք կամ ներմուծեք Excel ֆայլ։</p>}
      {products.map((product,i)=><details key={i} open={i===expanded?true:undefined}>
        <summary>{product.name || "Նոր ապրանք"}</summary>
        <div className="cabinet-form">
          {Object.entries(textFields).map(([field,[label,max]])=><label key={field}><span className="field-caption">{label}<FieldMark required={field!=="oldPrice"}/></span><input name={`product.${i}.${field}`} required={field!=="oldPrice"} value={product[field] ?? ""}
            maxLength={max} inputMode={field==="price" || field==="oldPrice"?"numeric":undefined}
            onChange={e=>edit(i,{[field]:e.target.value})}/></label>)}
          <label><span className="field-caption">Կարճ նկարագրություն<FieldMark/></span><textarea name={`product.${i}.short`} value={product.short} maxLength={300} onChange={e=>edit(i,{short:e.target.value})}/></label>
          <label><span className="field-caption">Ամբողջական նկարագրություն<FieldMark/></span><textarea name={`product.${i}.description`} value={product.description} maxLength={3000} onChange={e=>edit(i,{description:e.target.value})}/></label>
          <label><span className="field-caption">Կատեգորիա<FieldMark/></span><select name={`product.${i}.category`} value={product.category} onChange={e=>edit(i,{category:e.target.value})}>
            <option value="">Առանց կատեգորիայի</option>{categories.map(c=><option key={c.slug} value={c.slug}>{c.name || c.slug}</option>)}
          </select></label>
          <label><span className="field-caption">Առկայություն<FieldMark required/></span><select name={`product.${i}.status`} required value={product.status} onChange={e=>edit(i,{status:e.target.value})}>
            {Object.entries(availability).map(([value,label])=><option key={value} value={value}>{label}</option>)}
          </select></label>
          {[["sizes","Չափսեր"],["colors","Գույներ"]].map(([field,label])=><label key={field}><span className="field-caption">{label}՝ ստորակետերով
            <FieldMark/></span><input name={`product.${i}.${field}`} key={`${revision}:${importKey}:${product.slug}:${field}`} defaultValue={product[field].join(", ")} maxLength={1050} onChange={e=>edit(i,{[field]:tokens(e.target.value)})}/></label>)}
          <label><input type="checkbox" checked={product.featured} onChange={e=>edit(i,{featured:e.target.checked})}/> Ընտրված ապրանք<FieldMark/></label>
          <label><span className="field-caption">Լուսանկարներ (մինչև 5)<FieldMark/></span><input name={`product.${i}.photos`} type="file" accept={editorPhotoTypes.join(",")} multiple
            disabled={product.photos.length>=productPhotoLimit} onChange={e=>{void upload(i,e.target.files);}}/></label>
          {product.photos.map((photo,index)=><div key={photo.path}>
            {/* Upload preview uses the stored original. Public pages use responsive Next Image. */}
            <img src={assetUrl(workspace,photo)} width={96} height={72} alt={photo.alt || product.name}/>
            <label><span className="field-caption">Լուսանկարի նկարագրություն<FieldMark/></span><input maxLength={150} value={photo.alt}
              onChange={e=>edit(i,{photos:product.photos.map((pic,n)=>n===index?{...pic,alt:e.target.value}:pic)})}/></label>
            <button type="button" className="button secondary" onClick={()=>edit(i,{photos:product.photos.filter((_,n)=>n!==index)})}>Հեռացնել լուսանկարը</button>
          </div>)}
          <button type="button" className="button secondary" onClick={()=>setProducts(list=>list.filter((_,index)=>index!==i))}>Հեռացնել ապրանքը</button>
        </div>
      </details>)}
      <button type="button" className="button secondary" disabled={products.length>=limit}
        onClick={()=>{setExpanded(products.length);setProducts(list=>[...list,emptyProduct()]);}}>Ավելացնել ապրանք</button>
      <button type="button" className="button secondary" onClick={()=>download().catch(()=>setMessage("Ներբեռնումը չհաջողվեց։"))}>Արտահանել Excel</button>
      <label><span className="field-caption">Ներմուծել Excel<FieldMark/></span><input type="file" accept=".xlsx" onChange={event=>{
        const file=event.target.files[0];event.target.value="";void read(file);
      }}/></label>
      <p>Excel ֆայլում լուսանկարներ չեն լրացվում։ Նույն հղման անունով ապրանքների լուսանկարները պահպանվում են։</p>
      {imported && <div><p>Excel ֆայլը կփոխարինի խմբագրվող ցանկը՝ {imported.products.length} ապրանք, {imported.categories.length} կատեգորիա։</p>
        <button type="button" className="button secondary" onClick={()=>{
          setProducts(imported.products);setCategories(imported.categories);setImported(null);setExpanded(-1);setImportKey(key=>key+1);
        }}>Կիրառել ցանկում</button>
        <button type="button" className="button secondary" onClick={()=>setImported(null)}>Չեղարկել</button></div>}
      {products.length>0 && <label><span className="field-caption">Բեռնել նկարները խմբով<FieldMark/></span>
        <input type="file" aria-describedby="bulk-product-photo-hint" accept={editorPhotoTypes.join(",")} multiple onChange={event=>{
          setPhotoFiles(Array.from(event.target.files));setPhotoFailures([]);event.target.value="";
        }}/>
        <small id="bulk-product-photo-hint">Ֆայլի անունը պետք է համընկնի ապրանքի հղման անվան հետ, օրինակ՝ red-roses-25.jpg կամ red-roses-25-2.jpg։</small>
      </label>}
      {photoPreview && <div className="cabinet-form">
        <h3>Լուսանկարների նախադիտում</h3>
        {photoPreview.matched.map(({index,product,files})=><div key={index}>
          <strong>{product.name || product.slug} · {product.slug}</strong>
          <ul>{files.map((file,i)=><li key={i}>{file.name}</li>)}</ul>
        </div>)}
        <div className="admin-inline">
          <button type="button" className="button secondary" disabled={!photoPreview.matched.length}
            onClick={applyPhotoBatch}>Ավելացնել ընտրված լուսանկարները</button>
          <button type="button" className="button secondary" onClick={()=>setPhotoFiles([])}>Չեղարկել</button>
        </div>
      </div>}
      {(photoPreview?.unmatched || photoFailures).length>0 && <div>
        <h3>Բաց թողնված ֆայլեր</h3>
        <ul>{(photoPreview?.unmatched || photoFailures).map(({file,reason},i)=><li key={i}>{file.name} · {photoReasons[reason]}</li>)}</ul>
      </div>}
      <button type="button" className="button primary" onClick={save}>Պահպանել ապրանքացանկը</button>
    </fieldset>
    {message && <p role="status">{message}</p>}
  </section>;
}
