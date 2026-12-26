"use client";
import { FieldMark } from "../forms/labels";

import { paletteGroups,palettes } from "../tenant/palettes";
import { themeColors } from "../tenant/theme";

const tones=[["","Ձևանմուշի լռելյայնը"],["warm","Տաք"],["cool","Սառը"],["dark","Մուգ"]];
const fonts=[["elegant","Նրբագեղ"],["modern","Ժամանակակից"]];

function Swatch({colors}) {
  return <span className="editor-theme-sample" aria-hidden="true">
    <span className="editor-theme-thumbnail" style={{background:colors.paper,color:colors.text}}>
      <span style={{background:colors.surface}}>Աա</span>
      <i style={{background:colors.primary}}/><i style={{background:colors.band}}/>
    </span>
    <span className="editor-theme-dots">
      {[colors.paper,colors.surface,colors.primary,colors.band].map((color,i)=><i key={i} style={{background:color}}/>)}
    </span>
  </span>;
}

export default function ThemeSettings({industry,value,change,save,dirty,pending,error,admin}) {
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

  function swatch(key,label) {
    return <button key={key} type="button" className="editor-theme-option"
      aria-pressed={selection===key} disabled={pending} onClick={()=>select(key)}>
      <Swatch colors={themeColors(industry,{...value,palette:key})}/><span>{label}</span>
    </button>;
  }

  return <section className="card editor-settings">
    <h2 id="theme-colors-title">Գույներ</h2>
    <div className="editor-theme-options">
      {swatch("default","Ձևանմուշի լռելյայնը")}
      {selection==="olive" && swatch("olive",palettes.olive.label)}
    </div>
    {paletteGroups.map(group=><section key={group.key} aria-labelledby={`theme-${group.key}`}>
      <h3 id={`theme-${group.key}`}>{group.label}</h3>
      <div className="editor-theme-options">
        {Object.entries(group.palettes).map(([key,palette])=>swatch(key,palette.label))}
      </div>
    </section>)}
    <div className="editor-theme-options">
      <button type="button" className="editor-theme-option" aria-pressed={selection==="custom"}
        disabled={pending} onClick={()=>select("custom")}><Swatch colors={colors}/><span>Այլ գույն</span></button>
    </div>
    {selection==="custom" && <label className="editor-field"><span className="field-caption">Ձեր բրենդի գույնը
      <FieldMark/></span><input type="color" value={value.brand} disabled={pending}
        onChange={e=>change({...value,palette:"custom",brand:e.target.value})}/>
    </label>}
    {selection==="custom" && colors.adjusted && <p role="status">Գույնի երանգը հարմարեցվել է, որպեսզի տեքստը հստակ կարդացվի։</p>}
    {admin && <>
      <label className="editor-field"><span className="field-caption">Ֆոնի երանգ
        <FieldMark/></span><select value={value?.tone || ""} disabled={pending} onChange={e=>choice("tone",e.target.value)}>
          {tones.map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <label className="editor-field"><span className="field-caption">Տառատեսակ
        <FieldMark/></span><select value={value?.font || "elegant"} disabled={pending} onChange={e=>choice("font",e.target.value)}>
          {fonts.map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select>
      </label>
    </>}
    <div className="editor-inline">
      {error && <button type="button" className="button primary" disabled={!dirty || pending} onClick={save}>Կրկին պահպանել</button>}
      <button type="button" className="button secondary" disabled={pending || (admin ? value===null : selection==="default")}
        onClick={()=>admin?change(null):select("default")}>Վերականգնել լռելյայնը</button>
    </div>
    {dirty && <p role="status">Գույները պահպանվում են սևագրում…</p>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
