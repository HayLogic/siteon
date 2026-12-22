import { versionPattern } from "../../../../../../lib/forms/fields";
import { FormLegend,FieldMark,FieldHint } from "../../../../../../lib/forms/labels";
import { ActionForm } from "../../../../../../lib/forms/feedback";
import { requireAdmin } from "../../../../../../lib/admin";
import { saveLegal } from "./actions";

export default async function LegalSettings({searchParams}) {
  const {db}=await requireAdmin();
  const [{data:privacy},{data:contacts},{status}]=await Promise.all([
    db.rpc("marketing_privacy"),db.rpc("marketing_contacts"),searchParams,
  ]);
  return <>
    <h1>Գաղտնիություն և կոնտակտներ</h1>
    {status==="saved" && <p role="status">Պահպանված է։</p>}
    {status==="invalid" && <p role="alert">Ստուգեք դաշտերը կամ ընտրեք նոր տարբերակ։</p>}
    <ActionForm className="card admin-form" action={saveLegal.bind(null,"privacy")}><FormLegend/>
      <h2>Գաղտնիության քաղաքականություն</h2>
      <p>Ընթացիկ տարբերակ՝ {privacy?.version || "Տեքստը վերանայվում է"}</p>
      <label><span className="field-caption">Նոր տարբերակ<FieldMark required/></span><input name="version" required maxLength={40} pattern={versionPattern} /><FieldHint format="version"/></label>
      <label><span className="field-caption">Հրապարակվող տեքստ<FieldMark required/></span><textarea name="body" required maxLength={24000} rows={10} defaultValue={privacy?.body}/></label>
      <button className="button primary">Հրապարակել տարբերակը</button>
    </ActionForm>
    <ActionForm className="card admin-form" action={saveLegal.bind(null,"contacts")}><FormLegend/>
      <h2>HAYLOGIC LINE</h2>
      <label><span className="field-caption">Էլ․ փոստ<FieldMark/></span><input type="email" name="email" defaultValue={contacts?.email}/><FieldHint format="email"/></label>
      <label><span className="field-caption">Հեռախոս<FieldMark/></span><input type="tel" name="phone" placeholder="+374…" defaultValue={contacts?.phone}/><FieldHint format="phone"/></label>
      <label><span className="field-caption">WhatsApp-ի համար<FieldMark/></span><input type="tel" name="whatsapp" defaultValue={contacts?.whatsapp}/><FieldHint format="whatsapp"/></label>
      <label><span className="field-caption">Telegram-ի օգտանուն<FieldMark/></span><input name="telegram" defaultValue={contacts?.telegram}/><FieldHint format="telegram"/></label>
      <button className="button primary">Պահպանել կոնտակտները</button>
    </ActionForm>
  </>;
}
