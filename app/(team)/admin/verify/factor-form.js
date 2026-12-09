"use client";

import { useActionState, useState, useTransition } from "react";
import { enrollFactor, verifyFactor } from "../actions";

export default function FactorForm({ existingFactor }) {
  const [factor, setFactor] = useState(null);
  const [enrollError, setEnrollError] = useState(false);
  const [enrolling, startEnrollment] = useTransition();
  const [state, verify, verifying] = useActionState(verifyFactor, null);
  const factorId = existingFactor || factor?.factorId;

  if (!factorId) {
    return <>
      <p>Միացրեք նույնականացման հավելվածը՝ մուտքն ավարտելու համար։</p>
      {enrollError && <p role="alert">Չհաջողվեց կապել հավելվածը։ Կրկին փորձեք։</p>}
      <button className="button primary" disabled={enrolling} onClick={() => startEnrollment(async () => {
        const result = await enrollFactor();
        if (result.error) setEnrollError(true);
        else { setEnrollError(false); setFactor(result); }
      })}>Կապել հավելվածը</button>
    </>;
  }

  return <form className="admin-form" action={verify}>
    {factor && <div className="admin-factor">
      <p>Սքանավորեք QR կոդը կամ մուտքագրեք բանալին հավելվածում։</p>
      <img alt="Նույնականացման հավելվածի QR կոդ" width="175" height="175" src={factor.qr} />
      <code>{factor.secret}</code>
    </div>}
    <input type="hidden" name="factorId" value={factorId} />
    <label>Հավելվածի 6-նիշ կոդը<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required /></label>
    {state?.error && <p role="alert">Չհաջողվեց հաստատել կոդը։ Փորձեք նորից։</p>}
    <button className="button primary" disabled={verifying}>Հաստատել</button>
  </form>;
}
