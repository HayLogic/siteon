export function paymentMethod(input) {
  const value=typeof input==="string"?input.trim():"";
  if (/^[\p{L}\p{N} -]{1,60}$/u.test(value)) return {kind:"account",value};
  if (value.length>1000 || !/^https:\/\/[A-Za-z0-9][^\s<>"\\]*$/.test(value)) return null;
  const url=URL.parse(value);
  return url?.protocol==="https:" && url.hostname && !url.username && !url.password
    ? {kind:"link",value:url.href} : null;
}

export function walletInstructions(instructions) {
  return [["idram","Idram"],["telcell","Telcell"]].flatMap(([key,label])=>{
    const method=paymentMethod(instructions[key]);
    return method?[{...method,label}]:[];
  });
}

export const manualPaymentMethods={
  bank_transfer:"Բանկային փոխանցում",
  card_transfer:"Քարտային փոխանցում",
  idram:"Idram",
  telcell:"Telcell",
};

export function transferInstructions(settings={}) {
  const {bank_name,bank_account,bank_recipient,bank_transfer,card_number,cardholder}=settings || {};
  const transfers=[];
  if (bank_account) transfers.push({label:"Բանկային հաշիվ",details:[bank_name,bank_recipient].join(" · "),number:bank_account});
  else if (bank_transfer) transfers.push({label:"Բանկային փոխանցում",details:bank_transfer});
  if (card_number) transfers.push({label:"Քարտային փոխանցում",details:cardholder,number:card_number});
  return transfers;
}
