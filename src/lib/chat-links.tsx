"use client";

import React from "react";

function looksLikeUrl(text: string): boolean {
  const t = text.trim();
  return /^https?:\/\//i.test(t) || /^www\./i.test(t);
}

function shouldOpenInNewTab(href: string): boolean {
  if (!href || href.startsWith("#")) return false;
  if (typeof window === "undefined") return true;
  try {
    const url = new URL(href, window.location.origin);
    return url.hostname !== window.location.hostname;
  } catch {
    return true;
  }
}

function linkTextFromChildren(children: React.ReactNode): string {
  if (typeof children === "string" || typeof children === "number") {
    return String(children);
  }
  if (Array.isArray(children)) {
    return children.map(linkTextFromChildren).join("");
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(children)) {
    return linkTextFromChildren(children.props.children);
  }
  return "";
}

export function ChatMarkdownLink({
  href,
  children,
}: {
  href?: string;
  children?: React.ReactNode;
}) {
  if (!href) return <>{children}</>;

  const label = linkTextFromChildren(children).trim();
  const labelLooksLikeLink =
    looksLikeUrl(label) || label === href.trim();
  const openNewTab = shouldOpenInNewTab(href);

  return (
    <a
      href={href}
      className={`chat-message-link underline ${labelLooksLikeLink ? "" : "font-bold"}`}
      {...(openNewTab
        ? { target: "_blank", rel: "noopener noreferrer" }
        : {})}
    >
      {children}
    </a>
  );
}