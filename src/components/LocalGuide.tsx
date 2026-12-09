"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Guide } from "@/lib/types";
import { getLocal } from "@/lib/history";
import { decodeGuide } from "@/lib/share";
import { GuideView } from "./GuideView";

/** Fallback when the server doesn't have the guide: this browser's saved copy, or a portable #hash payload. */
export function LocalGuide({ id, intent = "" }: { id?: string; intent?: string }) {
  const [guide, setGuide] = useState<Guide | null | undefined>(undefined);
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    setGuide((hash && decodeGuide(hash)) || (id ? getLocal(id) : null));
  }, [id]);
  if (guide === undefined) return <div className="p-10 text-muted">Loading guide…</div>;
  if (!guide)
    return (
      <div className="max-w-[640px] mx-auto px-6 py-16">
        <h1 className="text-[20px] font-semibold mb-2">Guide not found</h1>
        <p className="text-muted">This server no longer has this guide and there's no saved copy in this browser. Ask whoever shared it to copy the link again from the guide, or <Link className="link" href="/">investigate the app again</Link>.</p>
      </div>
    );
  return <GuideView guide={guide} intent={intent} />;
}
