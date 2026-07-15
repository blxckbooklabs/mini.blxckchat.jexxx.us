"use client";

import { usePathname } from "next/navigation";

export function CrtOverlay() {
  const pathname = usePathname();
  const isArticle = pathname?.startsWith("/articles/") && pathname !== "/articles";

  return (
    <div
      className="crt-overlay"
      style={isArticle ? { opacity: 0.08 } : undefined}
    />
  );
}
