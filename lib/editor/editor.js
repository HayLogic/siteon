"use client";
import { focusError } from "../forms/feedback";
import { FieldMark,FormLegend } from "../forms/labels";

import { useCallback,useEffect,useRef,useState } from "react";
import { editorPageLabels } from "../tenant/pages";
import { pageSeo } from "../tenant/seo";
import { TenantSite } from "../tenant/blocks";
import { languageLabels } from "../tenant/languages";
import { blockFields,blockTitles,hasPlaceholder,validateBlocks } from "./fields";
import { Field } from "./forms";
import { publishEditor,saveEditor,saveEditorLogo,saveEditorTheme,uploadEditorPhoto } from "./actions";
import { parseThemeDesign } from "../tenant/theme";
import ThemeSettings from "./theme-settings";
import ExcelImport from "./excel-import";
import { LogoSettings,PublishedSiteLinks } from "./site-settings";
import "./editor.css";

const statusText={
  saved:"Պահված է", pending:"Պահպանվում է…", dirty:"Չպահված փոփոխություններ",
  invalid:"Ստուգեք նշված դաշտերը։", stale:"Սևագիրը փոխվել է։ Թարմացրեք էջը։",
  faq:"Հրապարակելուց առաջ լրացրեք 4–8 հարց ու պատասխան և միացրեք բաժինը։",
  placeholders:"Փոխարինեք դեղինով նշված օրինակային տեքստը։",
  published:"Հրապարակված է", limit:"Սահմանաչափը սպառվել է։",
};

export default function SiteEditor({page,pages,...props}) {
  const [drafts,setDrafts]=useState(pages);
  const [active,setActive]=useState(page.id);
  const [site,setSite]=useState(props.site);
  const [device,setDevice]=useState("phone");
  const [themeDraft,setThemeDraft]=useState(()=>parseThemeDesign(props.site.theme?.design));
  const current=drafts.find(draft=>draft.id===active);
  const updateDrafts=useCallback(saved=>{
    setDrafts(current=>current.map(draft=>saved.find(row=>row.id===draft.id) || draft));
  },[]);
  return <PageEditor {...props} key={active} site={site} page={current} pages={drafts}
    device={device} setDevice={setDevice} themeDraft={themeDraft} setThemeDraft={setThemeDraft} selectPage={setActive} updateDrafts={updateDrafts} setSite={setSite}/>;
}

function PageEditor({scope,site,page,pages,device,setDevice,themeDraft,setThemeDraft,selectPage,updateDrafts,setSite,schema,emergency=false,intakes=[]}) {
  const [themePending,setThemePending]=useState(false);
  const [themeError,setThemeError]=useState("");
  const themeDirty=JSON.stringify(themeDraft)!==JSON.stringify(parseThemeDesign(site.theme?.design));

  const saveTheme=useCallback(async()=>{
    if (themePending || !themeDirty) return;
    setThemePending(true);
    setThemeError("");
    try {
      const request=scope==="admin" || !themeDraft ? themeDraft :
        {palette:themeDraft.palette,...(themeDraft.brand && {brand:themeDraft.brand})};
      const result=await saveEditorTheme(scope,site.id,site.theme?.design ?? null,request);
      if (result.error) setThemeError(statusText[result.error] || statusText.invalid);
      else {
        setThemeDraft(result.design);
        setSite(current=>({...current,theme:{...current.theme,design:result.design}}));
        setStatus("saved");
      }
    } catch {setThemeError(statusText.invalid);}
    finally {setThemePending(false);}
  },[scope,site.id,site.theme?.design,themeDraft,themeDirty,themePending,setSite,setThemeDraft]);

  useEffect(()=>{
    if (!themeDirty || themePending || themeError) return;
    const timer=setTimeout(()=>void saveTheme(),500);
    return ()=>clearTimeout(timer);
  },[themeDirty,themePending,themeError,saveTheme]);

  function changeTheme(value) {
    setThemeError("");
    setThemeDraft(value);
  }
  const [blocks,setBlocks]=useState(page.blocks);
  const [seo,setSeo]=useState(page.seo || {});
  const [revision,setRevision]=useState(page.revision);
  const [status,setStatus]=useState("saved");
  const [json,setJson]=useState("");
  const [selected,setSelected]=useState("");
  const [publishing,setPublishing]=useState(false);
  const [published,setPublished]=useState(site.status==="live");
  const [logoPath,setLogoPath]=useState(site.logoPath);
  const [logoPending,setLogoPending]=useState(false);
  const [logoError,setLogoError]=useState("");
  const lastSaved=useRef(JSON.stringify([page.blocks,page.seo || {}]));
  const revisionRef=useRef(page.revision);
  const inFlight=useRef(false);
  const valid=validateBlocks(blocks,schema);
  const currentPage={...page,blocks,seo,revision:revisionRef.current};
  const allPages=pages.map(draft=>draft.id===page.id?currentPage:draft);
  const canPublishLocale=locale=>!locale || locale==="hy" || site.languageStatus?.[locale]==="ready";
  const translationDraft=!canPublishLocale(page.locale);
  const placeholders=allPages.some(draft=>canPublishLocale(draft.locale) &&
    (hasPlaceholder(draft.seo) || draft.blocks.some(block=>hasPlaceholder(block.content))));
  const dirty=JSON.stringify([blocks,seo])!==lastSaved.current;
  const generated=pageSeo({...site,pages:allPages},{...currentPage,seo:{}});
  const [switching,setSwitching]=useState(false);

  const save=useCallback(async(next,metadata,forceJson=false)=>{
    if(inFlight.current) return false;
    const snapshot=JSON.stringify([next,metadata]);
    if (snapshot===lastSaved.current) return true;
    if(!validateBlocks(next,schema)){setStatus("invalid");return false;}
    inFlight.current=true;
    setStatus("pending");
    try {
      const draft={id:page.id,revision:revisionRef.current,blocks:next,seo:metadata};
      const result=await saveEditor(scope,site.id,[draft],forceJson);
      if(result.error){setStatus(result.error);return false;}
      lastSaved.current=snapshot;
      revisionRef.current=result.revisions[page.id];
      setRevision(revisionRef.current);
      updateDrafts([{...page,...draft,revision:revisionRef.current}]);
      setStatus("saved");
      return true;
    } catch {setStatus("invalid");return false;}
    finally {inFlight.current=false;}
  },[page,schema,scope,site.id,updateDrafts]);

  useEffect(()=>{
    if(!dirty || !valid || publishing) return;
    const timer=setTimeout(()=>void save(blocks,seo),1600);
    return ()=>clearTimeout(timer);
  },[blocks,seo,dirty,valid,save,revision,publishing]);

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
    const changedPages=allPages.flatMap(draft=>{
      const next=draft.blocks.map(block=>{
        if(block.type==="hero") return {...block,content:{...block.content,title:intake.name}};
        if(["contacts","contact"].includes(block.type)) return {...block,content:{...block.content,
          ...(intake.phone&&{phone:intake.phone}),...(intake.email&&{email:intake.email}),
          ...(intake.intake?.address&&{address:intake.intake.address})}};
        return block;
      });
      return JSON.stringify(next)===JSON.stringify(draft.blocks)?[]:[{...draft,blocks:next}];
    });
    if (changedPages.length) void importBlocks(changedPages);
  }

  async function publish() {
    if (!valid) {
      const first=document.querySelector('.editor-fields [aria-invalid="true"]');
      const details=first?.closest("details");
      if (details) details.open=true;
      focusError(first);
      return;
    }
    if(publishing || logoPending || themeDirty || themePending || placeholders || translationDraft) return;
    setPublishing(true);
    try {
      if(!await save(blocks,seo)) return;
      const result=await publishEditor(scope,site.id);
      if(result.published) {setPublished(true);setSite(current=>({...current,status:"live"}));}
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
        setSite(current=>({...current,logoPath:result.path}));
        setStatus(current=>current==="published"?"saved":current);
      }
    } catch {setLogoError("Չհաջողվեց պահպանել լոգոն։");}
    finally {setLogoPending(false);}
  }

  async function importBlocks(next) {
    if (inFlight.current || publishing || next.some(draft=>!validateBlocks(draft.blocks,schema))) return false;
    inFlight.current=true;
    setStatus("pending");
    try {
      const result=await saveEditor(scope,site.id,next.map(({id,blocks,seo,revision})=>({id,blocks,seo,revision})));
      if (result.error) {setStatus(result.error);return false;}
      const saved=next.map(draft=>({...draft,revision:result.revisions[draft.id]}));
      updateDrafts(saved);
      const active=saved.find(draft=>draft.id===page.id);
      if (active) {
        lastSaved.current=JSON.stringify([active.blocks,active.seo]);
        revisionRef.current=active.revision;
        setRevision(active.revision);
        setBlocks(active.blocks);
      }
      setStatus("saved");
      return true;
    } catch {setStatus("invalid");return false;}
    finally {inFlight.current=false;}
  }

  async function switchPage(id) {
    if (inFlight.current || switching || logoPending || themePending || publishing || id===page.id) return;
    setSwitching(true);
    try {
      if (await save(blocks,seo)) selectPage(id);
    } finally {setSwitching(false);}
  }

  async function applyJson() {
    try {
      const next=JSON.parse(json);
      if(!Array.isArray(next)) throw Error("Invalid array");
      if(await save(next,seo,true)){setBlocks(next);setJson("");}
    } catch {setStatus("invalid");}
  }

  return <section className="site-editor">
    <nav aria-label="Էջեր" className="editor-inline editor-page-tabs">
      {pages.map(draft=><button key={draft.id} type="button" className="button secondary"
        aria-current={draft.id===page.id?"page":undefined} disabled={switching || status==="pending" || publishing || logoPending || themePending}
        onClick={()=>switchPage(draft.id)}>{(editorPageLabels[draft.slug] || draft.title)+(draft.locale && draft.locale!=="hy"?" · "+languageLabels[draft.locale]:"")}
        {(hasPlaceholder(draft.seo) || draft.blocks.some(block=>hasPlaceholder(block.content))) && <mark aria-label="Օրինակային տեքստ">!</mark>}
      </button>)}
    </nav>
    <div className="editor-toolbar">
      <p role="status">{statusText[dirty && status==="saved"?"dirty":status]}</p>
      <button type="button" className="button primary" disabled={site.status==="suspended" || publishing || logoPending || themeDirty || themePending || status==="pending" || placeholders || translationDraft} onClick={publish}>Հրապարակել</button>
      {translationDraft && <p>Այս լեզուն առայժմ սևագիր է։ Հրապարակելու համար «Լեզուներ» բաժնում նշեք «Պատրաստ»։</p>}
      {placeholders && <p>{statusText.placeholders}</p>}
    </div>
    {intakes.length>0 && <div className="editor-inline">
      <label><span className="field-caption">Գրանցման հայտ<FieldMark/></span><select value={selected} onChange={e=>setSelected(e.target.value)}>
        <option value="">Ընտրել հայտը</option>{intakes.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
      </select></label>
      <button className="button secondary" disabled={!selected || publishing || status==="pending"} type="button" onClick={fill}>Լրացնել հայտից</button>
    </div>}
    <ThemeSettings industry={site.theme?.key} value={themeDraft} change={changeTheme} save={saveTheme} admin={scope==="admin"}
      dirty={themeDirty} pending={themePending || publishing} error={themeError}/>
    <LogoSettings site={{...site,logoPath}} change={changeLogo} pending={logoPending || publishing} />
    {logoPending && <p role="status">Լոգոն պահպանվում է…</p>}
    {logoError && <p role="alert">{logoError}</p>}
    <ExcelImport pages={allPages} schema={schema} industryName={site.industryName} apply={importBlocks} disabled={publishing || status==="pending"}/>
    <div className="editor-grid">
      <div className="editor-panels">
        <details className="card"><summary>Որոնման կարգավորումներ (SEO)</summary>
          <div className="editor-fields">
            <label className="editor-field"><span className="field-caption">Էջի վերնագիր<FieldMark/></span><input maxLength={120}
              value={seo.pageHeading || ""} placeholder={page.title}
              onChange={event=>setSeo({...seo,pageHeading:event.target.value})}/></label>
            <label className="editor-field"><span className="field-caption">SEO վերնագիր<FieldMark/></span><input maxLength={120} value={seo.title || ""}
              placeholder={generated.title} onChange={event=>setSeo({...seo,title:event.target.value})}/></label>
            <label className="editor-field"><span className="field-caption">SEO նկարագրություն<FieldMark/></span><textarea maxLength={200} value={seo.description || ""}
              placeholder={generated.description} onChange={event=>setSeo({...seo,description:event.target.value})}/></label>
          </div>
        </details>
        {blocks.map((block,index)=>{
        const type=block.type==="contact"?"contacts":block.type;
        const source=page.locale==="hy"?null:pages.find(draft=>draft.locale==="hy" && draft.slug===page.slug)
          ?.blocks.find(item=>item.id===block.id)?.content;
        const fields=blockFields(schema,type).filter(field=>type!=="map" || field.key!=="address" ||
          Boolean(block.content.address));

        return <details className="card" key={block.id}>
          <summary>{blockTitles[type] || type}{hasPlaceholder(block.content) && <mark> Օրինակային տեքստ </mark>}</summary>
          {scope==="admin" && <div className="editor-inline">
            <label className="editor-toggle"><input type="checkbox" checked={block.enabled} onChange={e=>update(index,()=>({enabled:e.target.checked}))}/>Ցուցադրել<FieldMark/></label>
            <button type="button" className="button secondary" disabled={!index} onClick={()=>move(index,-1)} aria-label="Բլոկը վերև">↑</button>
            <button type="button" className="button secondary" disabled={index===blocks.length-1} onClick={()=>move(index,1)} aria-label="Բլոկը ներքև">↓</button>
          </div>}
          {type==="faq" && <p>Հրապարակելուց առաջ լրացրեք 4–8 հարց ու պատասխան։ Այս ցանկը նաև ցուցադրվում է գլխավոր էջում։</p>}
          {type==="about" && <p>Թիմում ավելացրեք միայն իրական մարդկանց և նշեք հաստատման դաշտը։</p>}
          {type==="testimonials" && <p>Ավելացրեք միայն իրական, ստուգված կարծիքներ՝ աղբյուրի հղումով։</p>}
          <form className="editor-fields" aria-label={blockTitles[type] || type} onSubmit={event=>event.preventDefault()}><FormLegend/>{fields.map(field=><div className={source?"translation-fields":undefined} key={field.key}>
            {source && <div lang="hy"><strong>{field.label} · Հայերեն</strong><p>{sourceText(source[field.key])}</p></div>}
            <Field field={field} value={block.content?.[field.key]} upload={upload} workspace={site.workspaceId}
              change={value=>update(index,b=>({content:{...b.content,[field.key]:value}}))}/>
          </div>)}</form>
        </details>;
      })}</div>
      <section className="card editor-preview">
        <h2>Նախադիտում</h2>
        <div className="editor-inline">
          <button type="button" className="button secondary" aria-pressed={device==="phone"} onClick={()=>setDevice("phone")}>Հեռախոս</button>
          <button type="button" className="button secondary" aria-pressed={device==="desktop"} onClick={()=>setDevice("desktop")}>Համակարգիչ</button>
        </div>
        <div className="editor-preview-scroll"><div className="editor-viewport" data-device={device}>
          <TenantSite site={{...site,logoPath,pages:allPages,theme:{...site.theme,design:themeDraft}}} page={currentPage} preview onPageChange={switchPage}/>
        </div></div>
      </section>
    </div>
    {emergency && <details className="card editor-emergency">
      <summary>Ընդլայնված</summary>
      <details onToggle={e=>{if(e.currentTarget.open)setJson(JSON.stringify(blocks,null,2));}}>
        <summary>JSON</summary>
        <label className="editor-field"><span className="field-caption">JSON<FieldMark/></span><textarea value={json} onChange={e=>setJson(e.target.value)} rows={12}/></label>
        <button className="button secondary" type="button" onClick={applyJson}>Պահպանել JSON սևագիրը</button>
      </details>
    </details>}
    {published && <PublishedSiteLinks url={site.publicUrl}/>}
  </section>;
}


function sourceText(value) {
  if (typeof value==="string") return value;
  if (!value || typeof value!=="object") return "—";
  return Object.entries(value).filter(([key])=>key!=="path")
    .map(([,item])=>sourceText(item)).filter(text=>text!=="—").join(" · ") || "—";
}

// TODO: an optional translation provider may propose draft field values here.
