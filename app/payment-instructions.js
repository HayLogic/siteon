import { transferInstructions, walletInstructions } from "../lib/payment-methods";
import CopyAccount from "./start/confirmation/copy-account";

export default function PaymentInstructions({reference, methods}) {
  const transfers=transferInstructions(methods);
  return <div className="start-form">
    {reference && <p>Փոխանցման նպատակում նշեք՝ <strong>{reference}</strong></p>}
    {transfers.map(({label,details,number})=><div key={label}>
      {number?<><p>{details}</p><CopyAccount label={label} value={number}/></>
        : <><strong>{label}</strong><p style={{whiteSpace:"pre-wrap"}}>{details}</p></>}
    </div>)}
    {walletInstructions(methods || {}).map(({label,kind,value})=>kind==="link"
      ? <a key={label} className="button secondary" href={value}>Վճարել {label}-ով ↗</a>
      : <CopyAccount key={label} label={label} value={value}/>)}
  </div>;
}
