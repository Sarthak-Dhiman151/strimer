"use client";

import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: { sitekey: string; callback: (token: string) => void },
      ) => string;
      remove: (id?: string) => void;
    };
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const SCRIPT_ID = "cf-turnstile-script";

/**
 * Cloudflare Turnstile widget. Renders nothing (and the server skips
 * verification) when NEXT_PUBLIC_TURNSTILE_SITE_KEY is unset — local dev and
 * preview stay friction-free.
 */
export function TurnstileWidget() {
  const ref = useRef<HTMLDivElement>(null);
  const [token, setToken] = useState("");

  useEffect(() => {
    if (!SITE_KEY || !ref.current) return;

    let widgetId: string | undefined;
    const render = () => {
      if (window.turnstile && ref.current && !widgetId) {
        widgetId = window.turnstile.render(ref.current, {
          sitekey: SITE_KEY,
          callback: (t: string) => setToken(t),
        });
      }
    };

    if (window.turnstile) {
      render();
    } else {
      let script = document.getElementById(
        SCRIPT_ID,
      ) as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement("script");
        script.id = SCRIPT_ID;
        script.src =
          "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        document.head.appendChild(script);
      }
      script.addEventListener("load", render);
      return () => script?.removeEventListener("load", render);
    }
    return () => {
      if (widgetId) window.turnstile?.remove(widgetId);
    };
  }, []);

  if (!SITE_KEY) return null;

  return (
    <>
      <input type="hidden" name="turnstileToken" value={token} />
      <div ref={ref} aria-label="Bot check" />
    </>
  );
}
