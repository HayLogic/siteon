import { FormLegend,FieldMark } from "../../../lib/forms/labels";
import { ActionForm } from "../../../lib/forms/feedback";
import { notificationDb } from "../../../lib/notifications/server";
import { uuid } from "../../../lib/admin-format";
import { acceptInvite } from "./actions";

export const metadata={robots:{index:false,follow:false},referrer:"no-referrer"};

export default async function Accept({searchParams}) {
  const {invite}=await searchParams;
  const db=notificationDb();
  const target=typeof invite==="string" && uuid.test(invite) && db
    ? (await db.rpc("cabinet_invite_target",{invite})).data:null;
  return <main className="cabinet-login"><section className="card">
    <h1>Ընդունել հրավերը</h1>
    {target?<ActionForm className="cabinet-form" action={acceptInvite}>
      <input type="hidden" name="invite" value={invite}/>
      {!target.existing && <><FormLegend/><label>Նոր գաղտնաբառ<FieldMark required/>
        <input name="password" type="password" required minLength={12} maxLength={1024} autoComplete="new-password"/>
      </label></>}
      <button className="button primary">Ընդունել հրավերը</button>
    </ActionForm>:<p>Հրավերը վավեր չէ կամ ժամկետանց է։ Խնդրեք նոր հղում։</p>}
  </section></main>;
}
