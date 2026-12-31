"use client";
import { useState } from "react";
import { commission } from "@/engine/commission";
import { usd } from "@/product/words";

const cents = (s: string) => { const n = Number(s.replace(/[$,\s]/g, "")); return Number.isFinite(n) && Math.abs(n) < 1e9 ? Math.round(n * 100) : null; };
/** One statement line, checked while you type. Nothing is sent. */
export function RateCheck() {
  const [sales, setSales] = useState("13,104.00"), [rate, setRate] = useState("7"), [split, setSplit] = useState("100"), [paid, setPaid] = useState("655.20");
  const s = cents(sales), p = cents(paid), r = Number(rate), part = Number(split), ok = s !== null && p !== null && rate.trim() !== "" && r >= 0 && r <= 100 && split.trim() !== "" && part >= 0 && part <= 100;
  const want = ok ? commission({ pct: r }, s, part) : 0, gap = ok ? want - p : 0;
  const box = (id: string, label: string, v: string, set: (x: string) => void) => <p><label htmlFor={id}>{label}</label><input id={id} inputMode="decimal" value={v} onChange={(e) => set(e.target.value)} /></p>;
  return (
    <div className="slip"><div className="slip-line">{box("rs", "Sales, $", sales, setSales)}{box("rr", "Your rate, %", rate, setRate)}{box("rp", "Your part, %", split, setSplit)}{box("rc", "They paid, $", paid, setPaid)}</div>
      <p className="slip-sum" aria-live="polite">{!ok ? "Enter numbers in all four boxes." : <><span>By the agreement: <b>{usd(want)}</b></span><strong className={gap > 0 ? "short" : undefined}>{gap > 0 ? `${usd(gap)} short` : gap < 0 ? `${usd(-gap)} too much` : "Right to the cent"}</strong></>}</p></div>
  );
}
