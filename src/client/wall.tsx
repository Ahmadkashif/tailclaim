"use client";
import { useState } from "react";
import { check } from "@/engine/check";
import { claim, type Group } from "@/engine/claim";
import { earnings } from "@/engine/commission";
import { addDays, daysBetween } from "@/engine/dates";
import type { Order, Terms } from "@/engine/types";
import { nice, short } from "@/product/words";
import { Key, Planner, type Strip } from "./planner";

const FIRST = "2026-04-01", LAST = "2026-09-30", /** By then the last of them is due. */ TODAY = "2026-10-16", SPAN = daysBetween(FIRST, LAST);
const order = (no: string, customer: string, placed: string, shipped: string, amount: number): Order => ({ id: no, no, customer, product: "", placed, amount, shipments: [{ id: `${no}s`, date: shipped, invoice: "", amount }] });
// Made-up orders. The sums below are worked out by the same code as in the product.
const ORDERS = [order("2210", "Fulton Tool", "2026-04-06", "2026-05-20", 1_420_000), order("2218", "Granite Mechanical", "2026-04-24", "2026-06-29", 3_860_000), order("2231", "Linden Equipment", "2026-05-11", "2026-08-06", 1_472_000), order("2239", "Fulton Tool", "2026-06-02", "2026-07-17", 2_875_500), order("2244", "Prairie Supply", "2026-06-15", "2026-09-22", 5_210_000), order("2260", "Harbor Fluid", "2026-07-20", "2026-08-28", 905_000)];
const SAYS = { all: "Pays on every order placed before the end", "shipped-within": "Pays only on what ships within 30 days", none: "Stops at the end", silent: "Doesn't say" } as const;
type Says = keyof typeof SAYS;

/** The wall planner on the home page. Drag the tape, or use the arrow keys. */
export function Wall() {
  const [n, setN] = useState(daysBetween(FIRST, "2026-07-06")), [says, setSays] = useState<Says>("all"), end = addDays(FIRST, n);
  const terms: Terms = { rates: [{ pct: 6 }], split: 100, earned: "shipped", pays: { days: 15, from: "month-end" }, tail: { orders: says, ...(says === "shipped-within" && { shipDays: 30 }) } };
  // An order placed after the tape was never yours. One shipped before it was paid the usual way.
  const results = check(ORDERS.flatMap((o) => earnings(terms, o)), [], FIRST).results;
  const c = claim({ terms, orders: ORDERS, quotes: [], results, ending: { end, by: "principal", noticeDays: null, handledMoney: false, noticeEnd: null }, state: null, today: TODAY });
  const strips = c.items.map((i): Strip => { const e = i.result.earning; return { id: e.id, name: e.customer, from: e.placed!, to: e.shipped, amount: i.unpaid, group: e.shipped! <= end ? "paid" : i.group }; });
  const sum = (g: Group) => strips.filter((s) => s.group === g).reduce((t, s) => t + (s.amount ?? 0), 0), at = strips.filter((s) => s.group === "owed").length, ask = strips.filter((s) => s.group === "decide").length;
  return (
    <div className="wall">
      <div className="grab"><Planner label="Six made-up orders on a wall planner, with a tape on the day the line ended" strips={strips} end={end} first={FIRST} last={LAST} />
        <input type="range" min={5} max={SPAN - 5} value={n} onChange={(e) => setN(+e.target.value)} aria-label="Day the line ended" aria-valuetext={nice(end)} /></div>
      <div className="wall-foot">
        <p className="tell">Drag the red tape to the day the line ended.</p>
        <p className="answer" aria-live="polite"><b>{short(ask ? sum("decide") : sum("owed"))}</b><span>{ask ? `on ${ask} ${ask === 1 ? "order" : "orders"} is yours to decide, if the line ended ${nice(end)}` : `still owed on ${at} ${at === 1 ? "order" : "orders"}, if the line ended ${nice(end)}`}</span></p>
        <p className="says"><label htmlFor="says">After the end, the agreement</label><select id="says" value={says} onChange={(e) => setSays(e.target.value as Says)}>{Object.entries(SAYS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></p>
      </div>
      <Key groups={(["owed", "decide", "out", "paid"] as const).filter((g) => strips.some((s) => s.group === g))} />
      <p className="made">The orders are made up, at a rate of 6%. The sums come from the program itself.</p>
    </div>
  );
}
