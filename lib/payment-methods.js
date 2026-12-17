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
