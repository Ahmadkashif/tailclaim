"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { cents } from "@/engine/money";
import { send } from "./send";

export function Tabs({ items, label }: { items: [string, string, string?][]; label: string }) {
  const at = usePathname(), own = [...items].sort((a, b) => b[0].length - a[0].length).find(([h]) => at === h || at.startsWith(`${h}/`))?.[0];
  const nav = useRef<HTMLElement>(null);
  // On a phone the row of tabs scrolls: keep the open one in view.
  useEffect(() => { const n = nav.current, a = n?.querySelector<HTMLElement>("[aria-current]"), box = n?.parentElement; for (const x of [n, box]) if (a && x && x.scrollWidth > x.clientWidth) x.scrollLeft += a.getBoundingClientRect().right - x.getBoundingClientRect().right + 24; }, [own]);
  return <nav aria-label={label} ref={nav}>{items.map(([href, name, mark]) => <Link key={href} href={href} aria-current={own === href ? "page" : undefined}>{name}{mark && <span className="count">{mark}</span>}</Link>)}</nav>;
}

export function Pick({ label, name, value, set, children, hint }: { label: string; name?: string; value: string; set: (v: string) => void; children: ReactNode; hint?: string }) {
  const id = useId();
  return <p data-part="field"><label htmlFor={id}>{label}</label><select id={id} name={name} value={value} onChange={(e) => set(e.target.value)} aria-describedby={hint ? `${id}-h` : undefined}>{children}</select>{hint && <small id={`${id}-h`}>{hint}</small>}</p>;
}
export function Area({ label, hint, ...x }: { label: string; hint?: string } & React.ComponentProps<"textarea">) {
  const id = useId();
  return <p data-part="field"><label htmlFor={id}>{label}</label><textarea id={id} rows={2} aria-describedby={hint ? `${id}-h` : undefined} {...x} />{hint && <small id={`${id}-h`}>{hint}</small>}</p>;
}

export const plainMoney = (c: number | null | undefined) => (c === null || c === undefined ? "" : (c / 100).toFixed(2));
/** Reads an amount or says which box is wrong. */
export function money(text: string | undefined, what: string): number {
  const c = cents(text ?? "");
  if (c === null) throw new Error(`${what}: give an amount such as 1,250.00.`);
  return c;
}
export function percent(text: string | undefined, what: string): number {
  const t = (text ?? "").replace(/[%\s]/g, "");
  if (!/^\d{1,3}(\.\d{1,4})?$/.test(t) || +t > 100) throw new Error(`${what}: give a percentage from 0 to 100.`);
  return +t;
}

/** One button for one change, then the page shows the new state. */
export function Act({ children, path, body, method = "PUT", quiet, of }: { children: string; path: string; body?: unknown; method?: string; quiet?: boolean; /** What it acts on, for people who cannot see the row. */ of?: string }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  return (
    <span data-part="act">
      <button type="button" className={quiet ? "quiet" : undefined} aria-label={of && `${children}, ${of}`} disabled={busy} onClick={async () => { setBusy(true); setError(""); try { await send(path, body, method); window.location.reload(); } catch (e) { setError((e as Error).message); setBusy(false); } }}>{children}</button>
      <span role="alert">{error}</span>
    </span>
  );
}
export function Copy({ text, children = "Copy" }: { text: string; children?: string }) {
  const [say, setSay] = useState("");
  return <span data-part="act"><button type="button" className="quiet" onClick={async () => { try { await navigator.clipboard.writeText(text); setSay("Copied."); } catch { setSay("Select the text and copy it."); } }}>{children}</button><span role="status">{say}</span></span>;
}
