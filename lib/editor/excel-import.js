"use client";
import { FieldMark } from "../forms/labels";

import { useState } from "react";
import { siteWorkbookSheets,readSiteWorkbook } from "./workbook";

const maxBytes=2*1024*1024;
const fileError="Չհաջողվեց կարդալ ֆայլը։ Ընտրեք մինչև 2 ՄԲ Excel (.xlsx) ֆայլ։";

function displayValue(value) {
  if (typeof value==="boolean") return value?"Այո":"Ոչ";
  return value==null || value===""?"—":String(value);
}

function Value({field,value}) {
  if (!Array.isArray(value)) return <span className="editor-import-value">{displayValue(value)}</span>;
  if (!value.length) return "—";
  return <ol className="editor-import-list">{value.map((row,index)=><li key={index}>
    {typeof row==="string"?row:field.fields.map(child=>`${child.label}՝ ${displayValue(row?.[child.key])}`).join(" · ")}
  </li>)}</ol>;
}

export default function ExcelImport({pages,schema,industryName,apply,disabled}) {
  const [pending,setPending]=useState(false);
  const [preview,setPreview]=useState(null);
  const [error,setError]=useState("");
  const stale=preview && JSON.stringify(pages)!==preview.base;

  async function download() {
    setPending(true);
    setError("");
    try {
      const {default:writeExcel}=await import("write-excel-file/browser");
      await writeExcel(siteWorkbookSheets(pages,schema,industryName)).toFile("siteon-բովանդակության-ձևանմուշ.xlsx");
    } catch {setError("Չհաջողվեց ներբեռնել ձևանմուշը։");}
    finally {setPending(false);}
  }

  async function upload(file) {
    if (!file) return;
    setPreview(null);
    setError("");
    if (!/\.xlsx$/i.test(file.name) || !file.size || file.size>maxBytes) {
      setError(fileError);
      return;
    }
    setPending(true);
    try {
      const {default:readExcel}=await import("read-excel-file/browser");
      const workbook=await readExcel(file,{trim:false});
      setPreview({...readSiteWorkbook(workbook,pages,schema),base:JSON.stringify(pages)});
    } catch {setError(fileError);}
    finally {setPending(false);}
  }

  async function confirm() {
    if (!preview || stale || preview.errors.length || disabled) return;
    setPending(true);
    setError("");
    try {
      if (await apply(preview.drafts)) setPreview(null);
      else setError("Չհաջողվեց լրացնել սևագիրը։ Ստուգեք խմբագրիչի կարգավիճակը։");
    } finally {setPending(false);}
  }

  return <section className="card editor-settings">
    <h2>Excel ներմուծում</h2>
    <div className="editor-inline">
      <button type="button" className="button secondary" disabled={pending} onClick={download}>Ներբեռնել Excel ձևանմուշը</button>
    </div>
    <label className="editor-field"><span className="field-caption">Վերբեռնել լրացված ֆայլը
      <FieldMark/></span><input type="file" accept=".xlsx" disabled={pending} onChange={event=>{
        const file=event.target.files[0];
        event.target.value="";
        void upload(file);
      }}/>
    </label>
    {pending && <p role="status">Մշակվում է…</p>}
    {error && <p role="alert">{error}</p>}
    {preview && <>
      {preview.errors.length>0 && <div role="alert"><h3>Ուղղեք ֆայլի սխալները</h3><ul className="editor-import-list">
        {preview.errors.map(({sheet,row,message},i)=><li key={i}>{sheet}, տող {row} — {message}</li>)}
      </ul></div>}
      {preview.changes.length>0 ? <>
        <h3>Սևագրում սպասվող փոփոխություններ</h3>
        {preview.changes.map(change=><details key={change.sheet} open>
          <summary>{change.sheet}</summary>
          <ul className="editor-import-list">{change.fields.map(field=><li key={field.key}>
            <strong>{field.label}</strong>
            <div>Նախկին՝ <Value field={field} value={field.before}/></div>
            <div>Նոր՝ <Value field={field} value={field.after}/></div>
          </li>)}</ul>
        </details>)}
      </> : !preview.errors.length && <p>Փոփոխություններ չկան։</p>}
      {stale && <p role="alert">Սևագիրը փոխվել է։ Կրկին վերբեռնեք ֆայլը։</p>}
      <div className="editor-inline">
        <button type="button" className="button primary" disabled={pending || disabled || stale || !!preview.errors.length || !preview.changes.length}
          onClick={confirm}>Հաստատել և լրացնել սևագիրը</button>
        <button type="button" className="button secondary" disabled={pending} onClick={()=>setPreview(null)}>Չեղարկել</button>
      </div>
    </>}
  </section>;
}
