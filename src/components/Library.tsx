"use client";
import { Select } from "@/components/Select";
import { useMemo, useState } from "react";
import Link from "next/link";
import { catalog, categories } from "@/lib/catalog";
import { AppIcon, AuthBadge, DifficultyMeter } from "./ui";

export function Library() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [onlyGuides, setOnlyGuides] = useState(false);
  const [auth, setAuth] = useState("Any");

  const rows = useMemo(() => {
    const s = q.toLowerCase();
    return catalog
      .filter((a) => (!s || a.name.toLowerCase().includes(s) || a.domain.includes(s) || a.slug.includes(s)) && (!cat || a.category === cat) && (!onlyGuides || a.guide) && (auth === "Any" || a.auth.includes(auth)))
      .sort((a, b) => Number(Boolean(b.guide)) - Number(Boolean(a.guide)));
  }, [q, cat, onlyGuides, auth]);

  return (
    <div className="flex gap-6 px-6 lg:px-10 py-8">
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2 mb-4">
          <h1 className="text-[20px] font-semibold">{cat ?? "Guide Library"}</h1>
          <span className="text-muted text-[13px]">{rows.length}</span>
        </div>
        <div className="card overflow-hidden">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="label text-left border-b border-line">
                <th className="px-4 py-2.5 font-normal">App</th>
                <th className="px-4 py-2.5 font-normal hidden md:table-cell">Slug</th>
                <th className="px-4 py-2.5 font-normal">Auth</th>
                <th className="px-4 py-2.5 font-normal">Guide</th>
                <th className="px-4 py-2.5 font-normal hidden lg:table-cell">Difficulty</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.slug} className="border-b border-line last:border-0 hover:bg-raised">
                  <td className="px-4 py-2.5">
                    <Link href={`/apps/${a.slug}`} className="flex items-center gap-2.5">
                      <AppIcon domain={a.domain} name={a.name} />
                      <span>{a.name}</span>
                    </Link>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-muted hidden md:table-cell">{a.slug.replace(/-/g, "")}</td>
                  <td className="px-4 py-2.5"><div className="flex gap-1 flex-wrap">{a.auth.map((x) => <AuthBadge key={x} type={x} />)}</div></td>
                  <td className="px-4 py-2.5">
                    {a.guide ? <span className="chip bg-ok-bg text-ok">Ready</span> : <span className="chip bg-raised text-muted">Agent on demand</span>}
                  </td>
                  <td className="px-4 py-2.5 hidden lg:table-cell">{a.difficulty ? <DifficultyMeter value={a.difficulty} compact /> : <span className="text-faint">–</span>}</td>
                  <td className="px-4 py-2.5 text-right text-faint"><Link href={`/apps/${a.slug}`}>›</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <aside className="w-[240px] shrink-0 hidden lg:flex flex-col gap-3 pt-8">
        <input className="input" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="card p-3 text-[13px] flex flex-col gap-2.5">
          <div className="font-medium">Filter & Sort</div>
          <label className="flex items-center justify-between text-muted">Has full guide <input type="checkbox" checked={onlyGuides} onChange={(e) => setOnlyGuides(e.target.checked)} /></label>
          <div className="flex items-center justify-between text-muted">Auth type
            <Select size="sm" ariaLabel="Auth type" value={auth} onChange={setAuth} className="w-[120px]"
              options={["Any", "OAuth2", "OAuth1", "API Key", "DCR OAuth"].map((x) => ({ value: x, label: x }))} />
          </div>
        </div>
        <div className="card p-3 text-[13px]">
          <div className="font-medium mb-2">Categories</div>
          <button className={`w-full flex justify-between py-1 ${!cat ? "text-fg" : "text-muted hover:text-fg"}`} onClick={() => setCat(null)}>All Apps <span>{catalog.length}</span></button>
          {categories.map((c) => (
            <button key={c} className={`w-full flex justify-between py-1 ${cat === c ? "text-fg" : "text-muted hover:text-fg"}`} onClick={() => setCat(c)}>
              {c} <span>{catalog.filter((a) => a.category === c).length}</span>
            </button>
          ))}
        </div>
        <Link href="/" className="card p-3 text-[13px] hover:bg-raised">
          <div className="font-medium">Not listed?</div>
          <div className="text-muted">Ask Composio Agent to investigate any app →</div>
        </Link>
      </aside>
    </div>
  );
}
