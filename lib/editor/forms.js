"use client";

import { useId,useRef,useState } from "react";
import { assetUrl } from "../tenant/content";
import { fieldError, hasPlaceholder, weekdays } from "./fields";

function RowList({items,change,render,add,label}) {
  const dragging=useRef(null);
  function move(from,to) {
    if (from===null || from===to || to<0 || to>=items.length) return;
    const reordered=[...items];
    reordered.splice(to,0,reordered.splice(from,1)[0]);
    change(reordered);
  }
  return <div className="editor-rows">
    {items.map((item,index)=><div className="editor-row" key={index}
      onDragOver={e=>{if(dragging.current!==null)e.preventDefault();}}
      onDrop={e=>{if(dragging.current!==null){e.preventDefault();move(dragging.current,index);dragging.current=null;}}}>
      <div className="editor-inline">
        <button type="button" className="button secondary" draggable
          onDragStart={e=>{dragging.current=index;e.dataTransfer.setData("text/plain",String(index));}}
          onDragEnd={()=>{dragging.current=null;}} aria-label="Քաշել և տեղափոխել">↕</button>
        <button type="button" className="button secondary" disabled={index===0} onClick={()=>move(index,index-1)} aria-label="Տեղափոխել վերև">↑</button>
        <button type="button" className="button secondary" disabled={index===items.length-1} onClick={()=>move(index,index+1)} aria-label="Տեղափոխել ներքև">↓</button>
        <button type="button" className="button secondary" onClick={()=>change(items.filter((_,i)=>i!==index))}>Հեռացնել</button>
      </div>
      {render(item,index,updated=>change(items.map((row,i)=>i===index?updated:row)))}
    </div>)}
    {add && <button type="button" className="button secondary" disabled={items.length>=40} onClick={()=>change([...items,add()])}>{label}</button>}
  </div>;
}

function PhotoFields({field,value,change,upload,workspace,multiple=false}) {
  const [pending,setPending]=useState(false);
  const [error,setError]=useState("");
  const id=useId();
  async function send(files) {
    if (!files.length || pending) return;
    setPending(true);
    setError("");
    const list=[];
    for (const file of Array.from(files).slice(0,multiple?40-(value?.length||0):1)) {
      const result=await upload(file).catch(()=>({error:"invalid"}));
      if (result?.image) list.push(result.image);
      else setError(result?.error==="limit"?"Պահեստի սահմանաչափը սպառվել է։":"Չհաջողվեց վերբեռնել։ Ընտրեք մինչև 3.5 ՄԲ լուսանկար։");
    }
    if (list.length) change(multiple?[...(Array.isArray(value)?value:[]),...list]:list[0]);
    setPending(false);
  }
  function photo(image,update) {
    return <div className="editor-photo">
      {assetUrl(workspace,image) && <img src={assetUrl(workspace,image)} width="90" height="68" alt=""/>}
      <label>Լուսանկարի նկարագրություն<input value={image.alt||""} maxLength={160}
        className={hasPlaceholder(image.alt)?"editor-placeholder":undefined} onChange={e=>update({...image,alt:e.target.value})}/></label>
    </div>;
  }
  return <fieldset className="editor-field" disabled={pending}>
    <legend>{field.label}</legend>
    <div className="editor-drop" onDragOver={e=>{if(e.dataTransfer.types.includes("Files")) e.preventDefault();}}
      onDrop={e=>{if(e.dataTransfer.files.length){e.preventDefault();send(e.dataTransfer.files);}}}>
      <label htmlFor={id}>Ընտրեք կամ քաշեք լուսանկարները</label>
      <input id={id} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple={multiple} disabled={pending}
        onChange={e=>{send([...e.target.files]);e.target.value="";}}/>
    </div>
    {pending && <p role="status">Վերբեռնվում է…</p>}
    {error && <p role="alert">{error}</p>}
    {multiple?<RowList items={Array.isArray(value)?value:[]} change={change} render={(item,_,update)=>photo(item,update)}/>:
      value?.path && <>{photo(value,change)}<button type="button" className="button secondary" onClick={()=>change(null)}>Հեռացնել լուսանկարը</button></>}
  </fieldset>;
}

export function Field({field,value,change,upload,workspace}) {
  const id=useId();
  const area=useRef(null);
  const error=fieldError(field,value);
  if (field.type==="image" || field.type==="image_list") {
    return <PhotoFields {...{field,value,change,upload,workspace}} multiple={field.type==="image_list"}/>;
  }
  if (field.type==="repeatable") {
    const items=Array.isArray(value)?value:[];
    return <fieldset className="editor-field"><legend>{field.label}</legend>
      {field.variant==="week"?<>
        {typeof value==="string" && value && <p>{value}</p>}
        {Object.entries(weekdays).map(([day,label])=>{
          const row=items.find(item=>item.day===day)||{day};
          return <fieldset key={day} className="editor-hours"><legend>{label}</legend>
            {field.fields.filter(f=>f.key!=="day").map(child=><Field key={child.key} field={child} value={row[child.key]}
              change={next=>change([...items.filter(item=>item.day!==day),{...row,[child.key]:next}])}/>)}
            {Boolean(row.from)!==Boolean(row.to) && <small role="alert">Նշեք բացման և փակման ժամերը։</small>}
          </fieldset>;
        })}
      </>:<RowList items={items} change={change} add={()=>({})} label="Ավելացնել տող" render={(row,index,update)=>
        <div className="editor-row-fields">{field.fields.map(child=><Field key={child.key} field={child} value={row[child.key]}
          change={next=>update({...row,[child.key]:next})} upload={upload} workspace={workspace}/>)}</div>}/>}
    </fieldset>;
  }
  if (field.type==="toggle") {
    return <label className="editor-toggle"><input type="checkbox" checked={value===true} onChange={e=>change(e.target.checked)}/>{field.label}</label>;
  }
  const text=typeof value==="string"?value:"";
  const props={id,value:text,onChange:e=>change(e.target.value),"aria-invalid":Boolean(error),
    "aria-describedby":error?id+"-error":undefined,className:hasPlaceholder(text)?"editor-placeholder":undefined};
  function bold() {
    const {selectionStart:start,selectionEnd:end}=area.current;
    change(text.slice(0,start)+"**"+text.slice(start,end)+"**"+text.slice(end));
    requestAnimationFrame(()=>{area.current?.focus();area.current?.setSelectionRange(start+2,end+2);});
  }
  return <div className="editor-field">
    <label htmlFor={id}>{field.label}</label>
    {field.rich && <button type="button" className="button secondary" onClick={bold}>Թավ տեքստ</button>}
    {field.type==="textarea"?<textarea {...props} ref={area} rows={field.rich?5:3} maxLength={4000}/>:
      <input {...props} type={field.type==="time"?"time":"text"} maxLength={250}
        inputMode={({phone:"tel",email:"email",url:"url",price:"decimal"})[field.type]}/>}
    {error && <small id={id+"-error"} role="alert">{error}</small>}
  </div>;
}
