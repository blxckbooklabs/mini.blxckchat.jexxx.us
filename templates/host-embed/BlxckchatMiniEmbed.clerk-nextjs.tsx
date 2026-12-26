"use client";

import { useAuth, useClerk } from "@clerk/nextjs";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  EMBED_ANCHOR_CLASS,
  EMBED_MESSAGE_TYPE,
  MINI_EMBED_ORIGIN,
  MINI_EMBED_URL,
  type BubbleOffset,
  type EmbedMessage,
  type EmbedSize,
  type PanelState,
  CLOSED_SIZE,
  applyDragDelta,
  clampBubbleOffset,
  clampOpenSize,
  clerkEmbedModalOptions,
  parseDragMessage,
  parseResizeMessage,
  readSavedBubbleOffset,
  saveBubbleOffset,
  shellRadiusClass,
} from "./blxckchat-mini-embed-host";

/**
 * BLXCKCHAT Mini — responsive iframe embed (mobile / tablet / desktop).
 * Mount inside ClerkThemeProvider in root layout.tsx.
 */
export function BlxckchatMiniEmbed() {
  const containerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const wasSignedInRef = useRef<boolean | null>(null);
  const [size, setSize] = useState<EmbedSize>({ ...CLOSED_SIZE });
  const [panelState, setPanelState] = useState<PanelState>("closed");
  const [bubbleOffset, setBubbleOffset] = useState<BubbleOffset | null>(null);
  const { openSignIn, openSignUp } = useClerk();
  const { isSignedIn } = useAuth();

  useEffect(() => {
    setBubbleOffset(readSavedBubbleOffset());
  }, []);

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
        const authOpts = clerkEmbedModalOptions();
        if (msg.mode === "sign-up") {
          void openSignUp(authOpts);
        } else {
          void openSignIn(authOpts);
        }
        return;
      }

      const drag = parseDragMessage(event.data);
      if (drag) {
        setBubbleOffset((prev) => {
          const next = applyDragDelta(
            prev,
            containerRef.current,
            drag.dx,
            drag.dy,
          );
          saveBubbleOffset(next);
          return next;
        });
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
    const onResize = () => {
      if (panelState === "open") {
        applyOpenSize();
      } else {
        setBubbleOffset((prev) => (prev ? clampBubbleOffset(prev) : prev));
      }
    };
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
      ref={containerRef}
      className={`${EMBED_ANCHOR_CLASS} ${shellRadiusClass(size)}`}
      style={{
        width: size.width,
        height: size.height,
        ...(panelState === "closed" && bubbleOffset
          ? { right: bubbleOffset.right, bottom: bubbleOffset.bottom }
          : {}),
      }}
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