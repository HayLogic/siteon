import { ActionForm } from "../forms/feedback";
import { FieldMark,FormLegend } from "../forms/labels";
import { amd } from "../admin-format";
import { extraLanguages,languageLabels,languageStatus } from "../tenant/languages";

export function LanguagePanel({languages,admin=false,manage,request,rate}) {
  return <section className="card"><h2>Լեզուներ</h2>
    <p>Հայերեն · ներառված</p>
    {extraLanguages.map(locale=>{
      const entry=languages.find(language=>language.locale===locale);
      const enabled=entry && entry.status!=="disabled";
      if (!admin && !enabled && !request) return null;
      return <div className="admin-inline" key={locale}>
        <strong>{languageLabels[locale]}</strong>
        <span>{enabled?languageStatus[entry.status]:"Անջատված"}{admin || enabled? ` · ${amd(entry?.price_amd ?? rate)} / ամիս`:""}</span>
        {admin && <>{!enabled?<ActionForm action={manage.bind(null,locale,"enable")}><button className="button secondary">Միացնել</button></ActionForm>:<>
          <ActionForm action={manage.bind(null,locale,"ready")}><button className="button primary">{entry.status==="ready"?"Հրապարակել թարգմանությունը":"Պատրաստ"}</button></ActionForm>
          <ActionForm action={manage.bind(null,locale,"disable")}><button className="button secondary">Անջատել</button></ActionForm>
        </>}</>}
        {!admin && !enabled && request && <ActionForm action={request.bind(null,locale)}><button className="button secondary">Ավելացնել լեզու</button></ActionForm>}
      </div>;
    })}
  </section>;
}

export function CatalogTranslation({catalog,translation,locale,save}) {
  return <details className="card"><summary>Խանութի թարգմանություն · {languageLabels[locale]}</summary>
    <ActionForm className="admin-form" action={save}><FormLegend/>
      {[["products",catalog.products,["name","short","description","sizes","colors"]],
        ["categories",catalog.categories,["name"]]].map(([group,rows,keys])=>rows.map(row=>
        <details key={group+":"+row.slug}><summary>{row.name}</summary>
          <div className="translation-fields">
            <div lang="hy">{keys.map(key=><p key={key}>{Array.isArray(row[key])?row[key].join(", "):row[key]}</p>)}</div>
            <div lang={locale}>{keys.map(key=>{
              const value=translation?.[group]?.[row.slug]?.[key] ?? row[key] ?? "";
              const label={name:"Անուն",short:"Կարճ նկարագրություն",description:"Ամբողջական նկարագրություն",sizes:"Չափսեր՝ ստորակետերով",colors:"Գույներ՝ ստորակետերով"}[key];
              return <label key={key}>{label}<FieldMark required={key==="name"}/>
                <textarea name={group+":"+row.slug+":"+key} required={key==="name"} defaultValue={Array.isArray(value)?value.join(", "):value} maxLength={key==="description"?3000:300}/>
              </label>;
            })}</div>
          </div>
        </details>))}
      <button className="button primary">Պահպանել թարգմանությունը</button>
    </ActionForm>
  </details>;
}
