"use client";
import { useState } from "react";

// Composio's icon mark, loaded from composio.dev. Black artwork, inverted in dark mode via .brand-mark.
const LOGO = "https://composio.dev/logos/composio-black.svg";

export function BrandMark({ size = 24 }: { size?: number }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return <span className="rounded-md bg-primary text-primary-fg grid place-items-center text-[13px] font-bold" style={{ width: size, height: size }}>C</span>;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={(el) => { if (el?.complete) { const probe = new Image(); probe.onerror = () => setFailed(true); probe.src = el.src; } }} src={LOGO} alt="Composio" width={size} height={size} className="brand-mark object-contain" onError={() => setFailed(true)} />;
}
