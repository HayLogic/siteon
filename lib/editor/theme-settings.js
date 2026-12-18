"use client";

import { palettes,themeColors } from "../tenant/theme";

const tones=[["","Ձևանմուշի լռելյայնը"],["warm","Տաք"],["cool","Սառը"],["dark","Մուգ"]];
const fonts=[["elegant","Նրբագեղ"],["modern","Ժամանակակից"]];

export default function ThemeSettings({industry,value,change,save,dirty,pending,error}) {
  const selection=value?.palette || "default";
  const colors=themeColors(industry,value);
  function select(palette) {
    const {brand,...rest}=value || {};
    change({...rest,palette,...(palette==="custom" && {brand:brand || colors.primary})});
  }
  function choice(field,selected) {
    const next={...value,palette:selection};
    if(selected) next[field]=selected;
    else delete next[field];
    change(next);
  }

  return <section className="card editor-settings">
    <h2>Գույներ</h2>
    <label className="editor-field">Գունապնակ
      <select value={selection} disabled={pending} onChange={e=>select(e.target.value)}>
        <option value="default">Ձևանմուշի լռելյայնը</option>
        {Object.entries(palettes).map(([key,palette])=><option key={key} value={key}>{palette.label}</option>)}
        <option value="custom">Ձեր բրենդի գույնը</option>
      </select>
    </label>
    <label className="editor-field">Ձեր բրենդի գույնը
      <input type="color" value={value?.brand || colors.primary} disabled={pending}
        onChange={e=>change({...value,palette:"custom",brand:e.target.value})}/>
    </label>
    <div className="editor-theme-swatches" aria-hidden="true">
      {[colors.paper,colors.surface,colors.primary,colors.band,colors.text].map((color,index)=>
        <span key={index} style={{backgroundColor:color}}/>)}
    </div>
    {selection==="custom" && colors.adjusted && <p role="status">Գույնի երանգը հարմարեցվել է, որպեսզի տեքստը հստակ կարդացվի։</p>}
    <label className="editor-field">Ֆոնի երանգ
      <select value={value?.tone || ""} disabled={pending} onChange={e=>choice("tone",e.target.value)}>
        {tones.map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select>
    </label>
    <label className="editor-field">Տառատեսակ
      <select value={value?.font || "elegant"} disabled={pending} onChange={e=>choice("font",e.target.value)}>
        {fonts.map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select>
    </label>
    <div className="editor-inline">
      <button type="button" className="button primary" disabled={!dirty || pending} onClick={save}>Պահպանել գույները</button>
      <button type="button" className="button secondary" disabled={pending || value===null}
        onClick={()=>change(null)}>Վերականգնել լռելլայնը</button>
    </div>
    {dirty && <p>Գույները դեռ չեն պահպանվել սևագրում։</p>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
