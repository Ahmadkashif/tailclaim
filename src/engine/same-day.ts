import type { Result } from "./check.ts";
import { commission, type Earning } from "./commission.ts";

/** Up to this many shipments of one order on one day, every order they could have been counted in is tried. */
export const TRY_ALL = 5;

/** The shipments of one order that left on the same day, two or more. Nobody can know which of them the principal counted first. */
export function sameDays(es: Earning[]): Earning[][] {
  const days = new Map<string, Earning[]>();
  for (const e of es) if (e.shipped) { const have = days.get(e.shipped); if (have) have.push(e); else days.set(e.shipped, [e]); }
  return [...days.values()].filter((d) => d.length > 1);
}

/**
 * The ways to count them, the order they were added first. With more than TRY_ALL there are too many ways, so four are tried:
 * as added, the other way round, and those to be paid now first or last. When all are to be paid by now, their sum is the same in every way.
 */
export function ways(day: Earning[], payable: (e: Earning) => boolean): Earning[][] {
  if (day.length > TRY_ALL) { const now = day.filter(payable), rest = day.filter((e) => !payable(e)); return [day, day.toReversed(), [...now, ...rest], [...rest, ...now]]; }
  const all = (left: Earning[]): Earning[][] => (left.length < 2 ? [left] : left.flatMap((e, i) => all(left.toSpliced(i, 1)).map((rest) => [e, ...rest])));
  return all(day);
}

/** One order's parts with one day counted in another way. The steps of the rate are filled again from the bottom. */
export function counted(es: Earning[], way: Earning[]): Earning[] {
  const ids = new Set(way.map((e) => e.id)), next = way[Symbol.iterator]();
  let sent = 0;
  return es.map((e) => (ids.has(e.id) ? next.next().value! : e)).map((e) => {
    const now = e.rate ? { ...e, commission: commission(e.rate, e.sales, e.split, sent) } : e;
    sent += e.sales;
    return now;
  });
}

/** What was paid too much on one shipment counts for another of that day. Returns how much was moved. */
export function together(day: Result[]): number {
  let moved = 0;
  const open = (r: Result) => r.state === "short" || r.state === "missing";
  for (const to of day.filter((r) => open(r) && r.short > 0)) for (const from of day) {
    const part = from.state === "over" || open(from) ? Math.min(to.short, -from.short) : 0;
    if (part <= 0) continue;
    for (const [r, n] of [[to, part], [from, -part]] as const) { r.paid += n; r.short -= n; r.state = r.short === 0 ? "right" : r.short > 0 ? "short" : "over"; if (!r.short) r.why = []; }
    moved += part;
  }
  return moved;
}
