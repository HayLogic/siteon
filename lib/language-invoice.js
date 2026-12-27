import { amd } from "./admin-format";
import { languageLabels } from "./tenant/languages";

export function invoiceLineText(line) {
  return (line.kind==="language"?"Լրացուցիչ լեզու՝ "+languageLabels[line.locale]:"Ամսական սպասարկում")+" — "+amd(line.amount);
}

