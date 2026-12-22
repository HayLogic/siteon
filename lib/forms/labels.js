import { formatHints } from "./fields";

export function FieldMark({required=false}) {
  return <span aria-hidden="true" className={required?"field-required":"field-optional"}>
    {required?" *":" (ըստ ցանկության)"}
  </span>;
}

export function FieldHint({format}) {
  const hint=formatHints[format];
  return hint?<small className="field-hint">{hint}</small>:null;
}

export function FormLegend() {
  return <p className="form-legend"><span className="field-required">*</span> — պարտադիր դաշտ</p>;
}
