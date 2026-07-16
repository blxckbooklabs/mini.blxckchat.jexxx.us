"use client";

import { useAuth, useClerk } from "@clerk/nextjs";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  EMBED_ANCHOR_CLASS,
  EMBED_MESSAGE_TYPE,
  MINI_EMBED_ORIGIN,
  MINI_EMBED_URL,
  type EmbedMessage,
  type EmbedSize,
  type PanelState,
  CLOSED_SIZE,
  clampOpenSize,
  hostAuthRedirect,
  parseResizeMessage,
  shellRadiusClass,
} from "./blxckchat-mini-embed-host";

/**
 * BLXCKCHAT Mini — responsive iframe embed (mobile / tablet / desktop).
 * Mount inside ClerkThemeProvider in root layout.tsx.
 */
export function BlxckchatMiniEmbed() {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const wasSignedInRef = useRef<boolean | null>(null);
  const [size, setSize] = useState<EmbedSize>({ ...CLOSED_SIZE });
  const [panelState, setPanelState] = useState<PanelState>("closed");
  const { openSignIn, openSignUp } = useClerk();
  const { isSignedIn } = useAuth();

  const applyOpenSize = useCallback(() => {
    setPanelState("open");
    setSize(clampOpenSize());
  }, []);

  const notifyIframeAuthSync = useCallback(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: EMBED_MESSAGE_TYPE, action: "auth-sync" },
      MINI_EMBED_ORIGIN,
    );
  }, []);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== MINI_EMBED_ORIGIN) return;
      const msg = event.data as EmbedMessage;
      if (!msg || msg.type !== EMBED_MESSAGE_TYPE) return;

      if (msg.action === "auth") {
        const href = hostAuthRedirect().redirectUrl;
        if (msg.mode === "sign-up") {
          void openSignUp({ redirectUrl: href, signUpForceRedirectUrl: href });
        } else {
          void openSignIn({ redirectUrl: href, signInForceRedirectUrl: href });
        }
        return;
      }

      const parsed = parseResizeMessage(event.data);
      if (!parsed) return;
      setPanelState(parsed.state);
      setSize(parsed.size);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [openSignIn, openSignUp]);

  useEffect(() => {
    if (panelState !== "open") return undefined;
    const onResize = () => applyOpenSize();
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
  }, [panelState, applyOpenSize]);

  useEffect(() => {
    const signedIn = isSignedIn === true;
    if (wasSignedInRef.current === null) {
      wasSignedInRef.current = signedIn;
      return;
    }
    if (signedIn && !wasSignedInRef.current) {
      notifyIframeAuthSync();
    }
    wasSignedInRef.current = signedIn;
  }, [isSignedIn, notifyIframeAuthSync]);

  return (
    <div
      className={`${EMBED_ANCHOR_CLASS} ${shellRadiusClass(size)}`}
      style={{ width: size.width, height: size.height }}
    >
      <iframe
        ref={iframeRef}
        src={MINI_EMBED_URL}
        title="BLXCKCHAT Mini"
        className="h-full w-full border-0 bg-transparent"
        style={{ backgroundColor: "transparent", colorScheme: "normal" }}
        allow="clipboard-write"
        loading="eager"
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </div>
  );
}