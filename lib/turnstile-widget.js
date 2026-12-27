"use client";

import Script from "next/script";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

export default function TurnstileWidget({ siteKey, action, resetKey, language }) {
  const container = useRef(null);
  const widget = useRef(null);
  const [ready, setReady] = useState(false);
  const { pending } = useFormStatus();
  const previous = useRef({ pending, resetKey });

  useLayoutEffect(() => {
    const api = window.turnstile;
    if (!ready || !api) return;

    const id = api.render(container.current, { sitekey: siteKey, action, size: "flexible", ...(language && {language}) });
    if (id == null) return;
    widget.current = { api, id };
    return () => {
      widget.current = null;
      api.remove(id);
    };
  }, [ready, siteKey, action, language]);

  useEffect(() => {
    const submitted = (previous.current.pending && !pending) || previous.current.resetKey !== resetKey;
    previous.current = { pending, resetKey };
    if (submitted && widget.current) {
      const { api, id } = widget.current;
      api.reset(id);
    }
  }, [pending, resetKey]);

  return <>
    <Script
      src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
      onLoad={() => setReady(true)}
      onReady={() => setReady(true)}
    />
    <div className="turnstile-widget" ref={container} />
  </>;
}
