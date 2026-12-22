"use client";
import { FieldMark } from "../forms/labels";

import { useState } from "react";
import { assetUrl } from "../tenant/content";

export function LogoSettings({site, change, pending}) {
  const src=assetUrl(site.workspaceId,{path:site.logoPath});
  return <section className="card editor-settings">
    <h2>Լոգո</h2>
    {src && <img className="editor-logo" src={src} alt={site.name}/>}
    <label className="editor-field"><span className="field-caption">Վերբեռնել լոգոն (PNG, JPG կամ WebP, մինչև 1 ՄԲ)
      <FieldMark/></span><input type="file" accept="image/png,image/jpeg,image/webp" disabled={pending}
        onChange={event=>{
          const file=event.target.files[0];
          event.target.value="";
          if (file) void change(file);
        }}/>
    </label>
    {src && <button type="button" className="button secondary" disabled={pending} onClick={()=>change(null)}>Հեռացնել լոգոն</button>}
  </section>;
}

export function PublishedSiteLinks({url}) {
  const [status,setStatus]=useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setStatus("Հղումը պատճենված է։");
    } catch {
      setStatus("Չհաջողվեց պատճենել։ Նշեք և պատճենեք վերևի հղումը։");
    }
  }

  return <section className="card editor-settings editor-public">
    <h2>Հրապարակված կայք</h2>
    <a href={url} target="_blank" rel="noopener noreferrer">{url}</a>
    <div className="editor-inline">
      <a className="button primary" href={url} target="_blank" rel="noopener noreferrer">Բացել կայքը</a>
      <button type="button" className="button secondary" onClick={copy}>Պատճենել հղումը</button>
    </div>
    {status && <p role="status">{status}</p>}
  </section>;
}
