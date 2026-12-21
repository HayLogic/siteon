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
    <form className="card admin-form" action={saveLegal.bind(null,"privacy")}>
      <h2>Գաղտնիության քաղաքականություն</h2>
      <p>Ընթացիկ տարբերակ՝ {privacy?.version || "Տեքստը վերանայվում է"}</p>
      <label>Նոր տարբերակ<input name="version" required maxLength={40} pattern="[A-Za-z0-9._-]+" /></label>
      <label>Հրապարակվող տեքստ<textarea name="body" required maxLength={24000} rows={10} defaultValue={privacy?.body}/></label>
      <button className="button primary">Հրապարակել տարբերակը</button>
    </form>
    <form className="card admin-form" action={saveLegal.bind(null,"contacts")}>
      <h2>HAYLOGIC LINE</h2>
      <label>Էլ․ փոստ<input type="email" name="email" defaultValue={contacts?.email}/></label>
      <label>Հեռախոս<input type="tel" name="phone" placeholder="+374…" defaultValue={contacts?.phone}/></label>
      <label>WhatsApp-ի համար<input type="tel" name="whatsapp" defaultValue={contacts?.whatsapp}/></label>
      <label>Telegram-ի օգտանուն<input name="telegram" defaultValue={contacts?.telegram}/></label>
      <button className="button primary">Պահպանել կոնտակտները</button>
    </form>
  </>;
}
