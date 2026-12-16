"use client";

import { useCallback,useEffect,useRef,useState } from "react";
import { TenantSite } from "../tenant/blocks";
import { blockFields,blockTitles,hasPlaceholder,validateBlocks } from "./fields";
import { Field } from "./forms";
import { publishEditor,saveEditor,saveEditorLogo,uploadEditorPhoto } from "./actions";
import ExcelImport from "./excel-import";
import { LogoSettings,PublishedSiteLinks } from "./site-settings";
import "./editor.css";

const statusText={
  saved:"Պահված է", pending:"Պահպանվում է…", dirty:"Չպահված փոփոխություններ",
  invalid:"Ստուգեք նշված դաշտերը։", stale:"Սևագիրը փոխվել է։ Թարմացրեք էջը։",
  placeholders:"Փոխարինեք դեղինով նշված օրինակային տեքստը։",
  published:"Հրապարակված է", limit:"Սահմանաչափը սպառվել է։",
};

export default function SiteEditor({scope,site,page,schema,emergency=false,intakes=[]}) {
  const [blocks,setBlocks]=useState(page.blocks);
  const [revision,setRevision]=useState(page.revision);
  const [status,setStatus]=useState("saved");
  const [device,setDevice]=useState("phone");
  const [json,setJson]=useState("");
  const [selected,setSelected]=useState("");
  const [publishing,setPublishing]=useState(false);
  const [published,setPublished]=useState(site.status==="live");
  const [logoPath,setLogoPath]=useState(site.logoPath);
  const [logoPending,setLogoPending]=useState(false);
  const [logoError,setLogoError]=useState("");
  const lastSaved=useRef(JSON.stringify(page.blocks));
  const revisionRef=useRef(page.revision);
  const inFlight=useRef(false);
  const valid=validateBlocks(blocks,schema);
  const placeholders=blocks.some(block=>hasPlaceholder(block.content));
  const dirty=JSON.stringify(blocks)!==lastSaved.current;

  const save=useCallback(async(next,forceJson=false)=>{
    if(inFlight.current) return false;
    const snapshot=JSON.stringify(next);
    if (snapshot===lastSaved.current) return true;
    if(!validateBlocks(next,schema)){setStatus("invalid");return false;}
    inFlight.current=true;
    setStatus("pending");
    try {
      const result=await saveEditor(scope,site.id,page.id,revisionRef.current,next,forceJson);
      if(result.error){setStatus(result.error);return false;}
      lastSaved.current=snapshot;
      revisionRef.current=result.revision;
      setRevision(result.revision);
      setStatus("saved");
      return true;
    } catch {setStatus("invalid");return false;}
    finally {inFlight.current=false;}
  },[page.id,schema,scope,site.id]);

  useEffect(()=>{
    if(!dirty || !valid || publishing) return;
    const timer=setTimeout(()=>void save(blocks),1600);
    return ()=>clearTimeout(timer);
  },[blocks,dirty,valid,save,revision,publishing]);

  function update(index,patch) {
    setStatus("dirty");
    setBlocks(current=>current.map((block,i)=>i===index?{...block,...patch(block)}:block));
  }

  function move(index,offset) {
    setStatus("dirty");
    setBlocks(current=>{
      const list=[...current];
      list.splice(index+offset,0,list.splice(index,1)[0]);
      return list;
    });
  }

  function fill() {
    const intake=intakes.find(row=>row.id===selected);
    if(!intake) return;
    setStatus("dirty");
    setBlocks(current=>current.map(block=>{
      if(block.type==="hero") return {...block,content:{...block.content,title:intake.name}};
      if(["contacts","contact"].includes(block.type)) return {...block,content:{...block.content,
        ...(intake.phone&&{phone:intake.phone}),...(intake.email&&{email:intake.email}),
        ...(intake.intake?.address&&{address:intake.intake.address})}};
      if(block.type==="map" && intake.intake?.address) return {...block,content:{...block.content,address:intake.intake.address}};
      return block;
    }));
  }

  async function publish() {
    if(publishing || logoPending || placeholders || !valid) return;
    setPublishing(true);
    try {
      if(!await save(blocks)) return;
      const result=await publishEditor(scope,site.id);
      if(result.published) setPublished(true);
      setStatus(result.error||"published");
    } catch {setStatus("invalid");}
    finally {setPublishing(false);}
  }

  function upload(file) {
    const form=new FormData();
    form.set("image",file);
    return uploadEditorPhoto(scope,site.id,form);
  }

  async function changeLogo(file) {
    setLogoPending(true);
    setLogoError("");
    try {
      const form=file?new FormData():null;
      if (form) form.set("image",file);
      const result=await saveEditorLogo(scope,site.id,logoPath,form);
      if (result.error) {
        setLogoError(["limit","stale"].includes(result.error)?statusText[result.error]:
          "Չհաջողվեց պահպանել լոգոն։ Ընտրեք մինչև 1 ՄԲ PNG, JPG կամ WebP ֆայլ։");
      } else {
        setLogoPath(result.path);
        setStatus(current=>current==="published"?"saved":current);
      }
    } catch {setLogoError("Չհաջողվեց պահպանել լոգոն։");}
    finally {setLogoPending(false);}
  }

  function importBlocks(next) {
    if (inFlight.current || publishing || !validateBlocks(next,schema)) return false;
    setBlocks(next);
    return save(next);
  }

  async function applyJson() {
    try {
      const next=JSON.parse(json);
      if(!Array.isArray(next)) throw Error("Invalid array");
      if(await save(next,true)){setBlocks(next);setJson("");}
    } catch {setStatus("invalid");}
  }

  return <section className="site-editor">
    <div className="editor-toolbar">
      <p role="status">{statusText[dirty && status==="saved"?"dirty":status]}</p>
      <button type="button" className="button primary" disabled={site.status==="suspended" || publishing || logoPending || status==="pending" || placeholders || !valid} onClick={publish}>Հրապարակել</button>
      {placeholders && <p>{statusText.placeholders}</p>}
    </div>
    {intakes.length>0 && <div className="editor-inline">
      <label>Գրանցման հայտ<select value={selected} onChange={e=>setSelected(e.target.value)}>
        <option value="">Ընտրել հայտը</option>{intakes.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
      </select></label>
      <button className="button secondary" disabled={!selected} type="button" onClick={fill}>Լրացնել հայտից</button>
    </div>}
    <LogoSettings site={{...site,logoPath}} change={changeLogo} pending={logoPending || publishing} />
    {logoPending && <p role="status">Լոգոն պահպանվում է…</p>}
    {logoError && <p role="alert">{logoError}</p>}
    <ExcelImport blocks={blocks} schema={schema} apply={importBlocks} disabled={publishing || status==="pending"}/>
    <div className="editor-grid">
      <div className="editor-panels">{blocks.map((block,index)=>{
        const type=block.type==="contact"?"contacts":block.type;
        const fields=blockFields(schema,type);
        return <details className="card" key={block.id}>
          <summary>{blockTitles[type] || type}{hasPlaceholder(block.content) && <mark> Օրինակային տեքստ </mark>}</summary>
          {scope==="admin" && <div className="editor-inline">
            <label className="editor-toggle"><input type="checkbox" checked={block.enabled} onChange={e=>update(index,()=>({enabled:e.target.checked}))}/>Ցուցադրել</label>
            <button type="button" className="button secondary" disabled={!index} onClick={()=>move(index,-1)} aria-label="Բլոկը վերև">↑</button>
            <button type="button" className="button secondary" disabled={index===blocks.length-1} onClick={()=>move(index,1)} aria-label="Բլոկը ներքև">↓</button>
          </div>}
          {type==="testimonials" && <p>Ավելացրեք միայն իրական, ստուգված կարծիքներ՝ աղբյուրի հղումով։</p>}
          <form className="editor-fields" aria-label={blockTitles[type] || type} onSubmit={event=>event.preventDefault()}>{fields.map(field=><Field key={field.key} field={field}
            value={block.content?.[field.key]} upload={upload} workspace={site.workspaceId}
            change={value=>update(index,b=>({content:{...b.content,[field.key]:value}}))}/>)}</form>
        </details>;
      })}</div>
      <section className="card editor-preview">
        <h2>Նախադիտում</h2>
        <div className="editor-inline">
          <button type="button" className="button secondary" aria-pressed={device==="phone"} onClick={()=>setDevice("phone")}>Հեռախոս</button>
          <button type="button" className="button secondary" aria-pressed={device==="desktop"} onClick={()=>setDevice("desktop")}>Համակարգիչ</button>
        </div>
        <div className="editor-preview-scroll"><div className="editor-viewport" data-device={device}>
          <TenantSite site={{...site,logoPath}} page={{...page,blocks}} preview/>
        </div></div>
      </section>
    </div>
    {emergency && <details className="card editor-emergency">
      <summary>Ընդլայնված</summary>
      <details onToggle={e=>{if(e.currentTarget.open)setJson(JSON.stringify(blocks,null,2));}}>
        <summary>JSON</summary>
        <label className="editor-field">JSON<textarea value={json} onChange={e=>setJson(e.target.value)} rows={12}/></label>
        <button className="button secondary" type="button" onClick={applyJson}>Պահպանել JSON սևագիրը</button>
      </details>
    </details>}
    {published && <PublishedSiteLinks url={site.publicUrl}/>}
  </section>;
}
