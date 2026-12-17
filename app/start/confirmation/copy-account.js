"use client";

import { useState } from "react";

export default function CopyAccount({label,value}) {
  const [status,setStatus]=useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("Պատճենված է։");
    } catch { setStatus("Ընտրեք և պատճենեք հաշվի համարը։"); }
  }
  return <div>
    <p><strong>{label}</strong> · <span>{value}</span></p>
    <button type="button" className="button secondary" onClick={copy}>Պատճենել {label}-ի հաշիվը</button>
    {status && <p role="status">{status}</p>}
  </div>;
}
