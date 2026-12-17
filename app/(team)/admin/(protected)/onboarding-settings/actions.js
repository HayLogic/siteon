"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "../../../../../lib/admin";
import { paymentMethod } from "../../../../../lib/payment-methods";

export async function saveOnboardingSettings(_,form) {
  const {db}=await requireAdmin();
  const fields=Object.fromEntries(["version","body","idram","telcell","bank"].map(name=>
    [name,String(form.get(name)??"").trim()]));
  const {version,body,idram,telcell,bank}=fields;
  const errors={};
  if (body && !version) errors.version="Մուտքագրեք պայմանագրի տարբերակը։";
  else if (version && !/^[A-Za-z0-9._-]{1,40}$/.test(version)) errors.version="Օգտագործեք մինչև 40 լատինատառ, թիվ, կետ, գծիկ կամ ընդգծման նշան։";
  if (version && !body) errors.body="Մուտքագրեք պայմանագրի տեքստը։";
  if (body.length>24000) errors.body="Պայմանագրի տեքստը չպետք է գերազանցի 24 000 նիշը։";
  for (const key of ["idram","telcell"]) {
    if (fields[key] && !paymentMethod(fields[key])) errors[key]="Մուտքագրեք վավեր HTTPS հղում կամ մինչև 60 նիշանոց հաշվի համար։";
  }
  if (bank.length>2000) errors.bank="Բանկային տվյալները չպետք է գերազանցեն 2 000 նիշը։";
  if (!idram && !telcell && !bank) errors.bank="Լրացրեք առնվազն մեկ վճարման եղանակ։";
  if (Object.keys(errors).length) return {errors};
  const {error}=await db.rpc("set_onboarding_settings",fields);
  if (error?.code==="23505") return {errors:{version:"Պայմանագրի այս տարբերակն արդեն գոյություն ունի։"}};
  if (error) return {message:"Չհաջողվեց պահպանել կարգավորումները։ Կրկին փորձեք։"};
  redirect("/admin/onboarding-settings?status=saved");
}
