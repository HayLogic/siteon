"use client";

import { useState, useTransition } from "react";
import { saveDraft } from "./actions";

const blockNames = { hero:"Գլխավոր",services:"Ծառայություններ",contact:"Կապ" };

export default function Editor({ initialBlocks, site, page, initialRevision }) {
  const [blocks,setBlocks] = useState(initialBlocks.map(block=>({...block, json:JSON.stringify(block.content,null,2)})));
  const [revision,setRevision] = useState(initialRevision);
  const [mode,setMode] = useState("mobile");
  const [message,setMessage] = useState("");
  const [pending,startTransition] = useTransition();

  function update(index, fields) {
    setBlocks(items => items.map((block,i) => i===index ? {...block,...fields} : block));
    setMessage("");
  }

  function move(index,offset) {
    setBlocks(items => {
      const reordered = [...items];
      const [block] = reordered.splice(index,1);
      reordered.splice(index+offset,0,block);
      return reordered;
    });
    setMessage("");
  }

  function submit(event) {
    event.preventDefault();
    let payload;
    try {
      payload = blocks.map(({json,...block}) => ({...block, content:JSON.parse(json)}));
    } catch {
      setMessage("Ստուգեք բլոկի JSON ձևաչափը։");
      return;
    }
    startTransition(async () => {
      const result = await saveDraft(site,page,revision,payload);
      if (!result.error) {
        setRevision(result.revision);
        setMessage("Սևագիրը պահպանված է։");
      } else {
        setMessage(result.error === "stale"
          ? "Սևագիրը փոխվել է։ Թարմացրեք էջը և կրկին փորձեք։"
          : "Չհաջողվեց պահպանել բլոկները։ Յուրաքանչյուր բլոկի բովանդակությունը պետք է լինի JSON օբյեկտ։");
      }
    });
  }

  return <div className="admin-grid">
    <section className="card"><h2>Բլոկների խմբագրիչ</h2>
      <form onSubmit={submit} className="admin-form">
        {blocks.map(({id,type,enabled,json},i)=><fieldset className="admin-block" key={id} disabled={pending}>
          <legend>{blockNames[type] || type}</legend>
          <div className="admin-inline">
            <label className="admin-check"><input type="checkbox" checked={enabled} onChange={e=>update(i,{enabled:e.target.checked})} />Ցուցադրել</label>
            <button className="button secondary" type="button" disabled={i===0} onClick={()=>move(i,-1)} aria-label={`Վերև՝ ${blockNames[type] || type}`}>↑</button>
            <button className="button secondary" type="button" disabled={i===blocks.length-1} onClick={()=>move(i,1)} aria-label={`Ներքև՝ ${blockNames[type] || type}`}>↓</button>
          </div>
          <label>Բովանդակություն (JSON)<textarea rows={5} value={json} onChange={e=>update(i,{json:e.target.value})} /></label>
        </fieldset>)}
        <button className="button primary" disabled={pending}>Պահպանել սևագիրը</button>
        {message && <p role="status">{message}</p>}
      </form>
    </section>
    <section className="card"><h2>Նախադիտում</h2>
      <div className="admin-inline">{[["mobile","Հեռախոս"],["desktop","Համակարգիչ"]].map(([value,label])=>
        <button key={value} type="button" aria-pressed={mode===value} className={`button ${mode===value?"primary":"secondary"}`} onClick={()=>setMode(value)}>{label}</button>)}</div>
      <div className={`admin-preview preview-${mode}`}>
        {blocks.filter(b=>b.enabled).map(b=>{
          let content;
          try { content = JSON.parse(b.json); } catch { return null; }
          if (!content || typeof content !== "object" || Array.isArray(content)) return null;
          const title = typeof content.title === "string" ? content.title : blockNames[b.type];
          return <article key={b.id}><h3>{title}</h3>{typeof content.text === "string" && <p>{content.text}</p>}
            {Array.isArray(content.items) && <ul>{content.items.filter(item=>typeof item==="string").map((item,i)=><li key={i}>{item}</li>)}</ul>}
          </article>;
        })}
      </div>
    </section>
  </div>;
}
