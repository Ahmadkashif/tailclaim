import type { ReactNode } from "react";
import { addDays, daysBetween, monthEnd } from "@/engine/dates";
import { nice, short } from "@/product/words";

export type StripGroup = "owed" | "due" | "later" | "decide" | "out" | "paid";
export type Strip = { id: string; name: string; from: string; /** Null: not shipped yet. */ to: string | null; /** Null: not known yet. */ amount: number | null; group: StripGroup };
export const GROUP: Record<StripGroup, string> = { owed: "Owed now", due: "Earned, not due yet", later: "Covered, not yet earned", decide: "You decide", out: "Left out", paid: "Paid" };

/** A wall planner: one strip for each order, from the day it was placed to the day it shipped, and a tape on the day the line ended. */
export function Planner({ strips, end, first, last, label, children }: { strips: Strip[]; end: string | null; first: string; last: string; label: string; children?: ReactNode }) {
  const days = Math.max(1, daysBetween(first, last)), x = (d: string) => Math.max(0, Math.min(100, (daysBetween(first, d) / days) * 100));
  const months: string[] = []; for (let m = `${first.slice(0, 7)}-01`; m <= last; m = addDays(monthEnd(m), 1)) months.push(m);
  return (
    <figure className="planner" aria-label={label}>
      <div className="board">
        <div className="months" aria-hidden="true">{months.map((m, i) => <span key={m} style={{ left: `${x(m)}%`, width: `${x(addDays(monthEnd(m), 1)) - x(m)}%` }} className={i % 2 ? "alt" : undefined}><b>{new Date(`${m}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short" })}</b></span>)}</div>
        <ul>{strips.map((s) => { const a = x(s.from), b = s.to ? x(s.to) : 100, tight = b - a < 34, flip = tight && b > 62; return (
          <li key={s.id}><span className={`strip ${s.group}${s.to ? "" : " open"}`} style={{ left: `${a}%`, width: `max(14px, ${b - a}%)` }} aria-hidden="true" />
            <span className={`tag ${s.group}`} style={flip ? { right: `calc(${100 - a}% + 6px)` } : { left: tight ? `calc(${b}% + 6px)` : `calc(${a}% + 8px)` }} data-in={!tight || undefined}><b>{s.amount === null ? "?" : short(s.amount)}</b> <span>{s.name}</span><span className="hide">{s.amount === null && ", sum not known yet"}, {GROUP[s.group]}, ordered {nice(s.from)}, {s.to ? `shipped ${nice(s.to)}` : "not shipped yet"}</span></span></li>); })}</ul>
        {end && <span className="tape" style={{ left: `${x(end)}%` }} aria-hidden="true"><b>Line ended</b></span>}
      </div>
      {children}
    </figure>
  );
}
export const Key = ({ groups }: { groups: StripGroup[] }) => <p className="key">{groups.map((g) => <span key={g}><i className={g} />{GROUP[g]}</span>)}</p>;
