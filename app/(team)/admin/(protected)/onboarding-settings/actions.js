"use server";

import { revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "../../../../../lib/admin";
import { paymentMethod } from "../../../../../lib/payment-methods";

export async function saveOnboardingSettings(_,form) {
  const {db}=await requireAdmin();
  const fields=Object.fromEntries(["version","body","idram","telcell","bank","bank_name","bank_account","bank_recipient","card_number","cardholder"].map(name=>
    [name,String(form.get(name)??"").trim()]));
  const {version,body,bank}=fields;
  const errors={};
  if (body && !version) errors.version="Մուտքագրեք պայմանագրի տարբերակը։";
  else if (version && !/^[A-Za-z0-9._-]{1,40}$/.test(version)) errors.version="Օգտագործեք մինչև 40 լատինատառ, թիվ, կետ, գծիկ կամ ընդգծման նշան։";
  if (version && !body) errors.body="Մուտքագրեք պայմանագրի տեքստը։";
  if (body.length>24000) errors.body="Պայմանագրի տեքստը չպետք է գերազանցի 24 000 նիշը։";
  for (const key of ["idram","telcell"]) {
    if (fields[key] && !paymentMethod(fields[key])) errors[key]="Մուտքագրեք վավեր HTTPS հղում կամ մինչև 60 նիշանոց հաշվի համար։";
  }
  if (bank.length>2000) errors.bank="Բանկային տվյալները չպետք է գերազանցեն 2 000 նիշը։";
  const bankFields=["bank_name","bank_account","bank_recipient"];
  const cardFields=["card_number","cardholder"];
  for (const group of [bankFields,cardFields]) {
    if (group.some(key=>fields[key])) {
      for (const key of group) if (!fields[key]) errors[key]="Լրացրեք այս դաշտը։";
    }
  }
  for (const key of ["bank_name","bank_recipient","cardholder"]) {
    if (fields[key].length>120) errors[key]="Օգտագործեք մինչև 120 նիշ։";
  }
  if (fields.bank_account && !/^[\p{L}\p{N} -]{1,60}$/u.test(fields.bank_account)) {
    errors.bank_account="Մուտքագրեք մինչև 60 նիշանոց հաշվեհամար։";
  }
  if (fields.card_number && (!/^[0-9 -]{13,25}$/.test(fields.card_number) ||
    !/^[0-9]{13,19}$/.test(fields.card_number.replace(/[ -]/g,"")))) {
    errors.card_number="Մուտքագրեք քարտի համար՝ 13–19 թվանշանով։";
  }
  if (![...bankFields,...cardFields].some(key=>fields[key])) {
    errors.bank_account ||= "Լրացրեք բանկային կամ քարտային փոխանցման տվյալները։";
  }
  if (Object.keys(errors).length) return {errors};
  const {error}=await db.rpc("set_onboarding_settings",fields);
  if (error?.code==="23505") return {errors:{version:"Պայմանագրի այս տարբերակն արդեն գոյություն ունի։"}};
  if (error) return {message:"Չհաջողվեց պահպանել կարգավորումները։ Կրկին փորձեք։"};
  revalidateTag("start-offer",{expire:0});
  redirect("/admin/onboarding-settings?status=saved");
}
