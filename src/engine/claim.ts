import type { Result } from "./check.ts";
import { addDays } from "./dates.ts";
import { type Ending, type Late, laws, salesUntil } from "./law.ts";
import type { Order, Quote, Terms } from "./types.ts";

/**
 * owed: the agreement's words cover it and it has been earned. later: covered, but it has not shipped or been paid for yet.
 * due: earned, but the agreement's day for paying it has not come. decide: a person must say. out: the agreement's words leave it out.
 */
export type Group = "owed" | "due" | "later" | "decide" | "out";
/** `unpaid` is what the statements leave open. `left` is what is still open after the payments that came later. */
export type Item = { result: Result; unpaid: number; left: number; group: Group; chosen: boolean; why: string; due: string | null; lawBy: string | null; late: Late | null };
export type Line = Ending & { noticeEnd: string | null };
export type Claim = { items: Item[]; quotes: { quote: Quote; until: string | null }[]; owed: number; /** Earned, and payable on a later day. */ notDue: number; later: number; decide: number; out: number; law: string | null; /** Past the law's day and still unpaid. Never more than what is left of the claim. */ overdue: number; /** The most the law names for what is overdue. */ most: number; /** Paid, but after the law's day. No sum is built on it. */ paidLate: number };
export type Payment = { on: string; amount: number };
/** What a named person decided, by the id of the earning. */
export type Choices = Record<string, "in" | "out">;

const nice = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" });

export function claim(x: { terms: Terms; orders: Order[]; quotes: Quote[]; results: Result[]; ending: Line; /** Only when the owner confirmed that the law fits. */ state: string | null; today: string; choices?: Choices; payments?: Payment[] }): Claim {
  const { terms, ending, today, choices = {} } = x, law = (x.state && laws[x.state]) || null, { end } = ending, orders = new Map(x.orders.map((o) => [o.id, o])), quotes = new Map(x.quotes.map((q) => [q.no, q])), won = new Set(x.orders.map((o) => o.quote).filter(Boolean));
  let paidLate = 0;
  const items = x.results.flatMap((r): Item[] => {
    const e = r.earning, o = orders.get(e.orderId)!, unpaid = e.rate ? e.commission - r.paid : 0;
    if (unpaid === 0 && e.rate) return [];
    let [group, why] = place(r, o), chosen = false;
    const pick = choices[e.id];
    if (pick && (group === "decide" || group === "out" || pick === "out")) { chosen = true; group = pick === "out" ? "out" : e.earned ? "owed" : "later"; }
    const owed = { earning: e, unpaid }, counts = group === "owed" && unpaid > 0, lawBy = law && counts ? law.payBy(owed, ending) : null;
    // Nothing is owed now before its day, unless the law's day came first.
    if (counts && e.due && e.due > today && !(lawBy && lawBy <= today)) group = "due";
    return [{ result: r, unpaid, left: group === "owed" || group === "due" ? Math.max(0, unpaid) : unpaid, group, chosen, why, due: e.due, lawBy, late: law && counts ? law.late(owed, ending, today) : null }];
  });

  function place(r: Result, o: Order): [Group, string] {
    const e = r.earning, ready: Group = e.earned ? "owed" : "later";
    if (!e.rate) return ["decide", e.near ? r.why.join(" ") : e.clash.length ? `${r.why.join(" ")} Or leave the order out.` : "The agreement has no rate for this sale. Add one, or leave the order out."];
    if (e.commission < 0 || e.commission < r.paid) return ["decide", e.sales < 0 ? "A return that no statement has taken off yet. An honest claim takes it off." : "The statements paid more than the agreement gives. The principal may ask for it back."];
    if (!e.placed) return ["decide", "We don't have the day this order was placed. Add it to the order."];
    if (e.placed > end) {
      const q = o.quote ? quotes.get(o.quote) : null;
      if (q && q.date <= end && terms.tail.quoteDays !== undefined) {
        const until = addDays(end, terms.tail.quoteDays);
        return e.placed <= until ? shipping(e.shipped, ready, `Your quote ${q.no} was given before the end, and the order came within ${terms.tail.quoteDays} days.`) : ["out", `Your quote ${q.no} became an order after ${nice(until)}, the last day the agreement allows.`];
      }
      if (e.placed <= salesUntil(law?.code ?? null, end, ending.noticeEnd)) return ["decide", "The order came after the end but inside the notice period. Minnesota's law may cover it."];
      if (q && q.date <= end) return ["decide", `Your quote ${q.no} was given before the end. The agreement does not say what happens to quotes.`];
      return ["out", "The order was placed after the line ended."];
    }
    if (e.earned && e.earned <= end) return ["owed", "Earned before the line ended."];
    return shipping(e.shipped, ready, "The order was placed before the line ended.");
  }
  /** What the agreement says about goods that ship after the end. */
  function shipping(shipped: string | null, ready: Group, because: string): [Group, string] {
    const t = terms.tail, law37 = " Minnesota's law may still cover it, because the sale was made before the end.";
    if (shipped && shipped <= end) return [ready, because];
    if (t.orders === "all") return [ready, because];
    if (t.orders === "silent") return ["decide", `${because} The agreement does not say what happens to orders that ship after the end.`];
    if (t.orders === "none") return law?.code === "MN" ? ["decide", `The agreement stops commission at the end.${law37}`] : ["out", "It shipped after the end, and the agreement stops commission there."];
    const until = addDays(end, t.shipDays ?? 0);
    if (shipped ? shipped <= until : today <= until) return [ready, shipped ? `${because} It shipped by ${nice(until)}, as the agreement asks.` : `${because} It counts if it ships by ${nice(until)}.`];
    return law?.code === "MN" ? ["decide", `It did not ship by ${nice(until)}, the last day in the agreement.${law37}`] : ["out", `It did not ship by ${nice(until)}, the last day the agreement allows.`];
  }
  settle();
  /**
   * Payments, and returns that were counted in, go first against what the law calls overdue, then against what has been due longest.
   * No law says how, so this is our rule. It gives the lowest figure for what the law may add.
   */
  function settle() {
    const day = (i: Item) => i.lawBy ?? i.due ?? "9999", open = items.filter((i) => (i.group === "owed" || i.group === "due") && i.unpaid > 0).sort((a, b) => Number(a.group === "due") - Number(b.group === "due") || Number(!a.late) - Number(!b.late) || day(a).localeCompare(day(b)) || (a.result.earning.placed ?? "").localeCompare(b.result.earning.placed ?? ""));
    const returns = -items.filter((i) => i.group === "owed" && i.unpaid < 0).reduce((n, i) => n + i.unpaid, 0);
    for (const p of [{ on: "", amount: returns }, ...(x.payments ?? []).toSorted((a, b) => a.on.localeCompare(b.on))]) {
      let rest = p.amount;
      for (const i of open) {
        const part = Math.min(rest, i.left);
        i.left -= part; rest -= part;
        if (i.lawBy && p.on > i.lawBy) paidLate += part;
      }
    }
    for (const i of open) if (i.late) i.late = i.left > 0 ? law!.late({ earning: i.result.earning, unpaid: i.left }, ending, today) : null;
  }
  const sum = (g: Group) => items.filter((i) => i.group === g).reduce((n, i) => n + i.unpaid, 0);
  const open = x.quotes.filter((q) => q.date <= end && !won.has(q.no)).map((quote) => ({ quote, until: terms.tail.quoteDays === undefined ? null : addDays(end, terms.tail.quoteDays) })).filter((q) => q.until === null || q.until >= today);
  return { items, quotes: open, owed: sum("owed"), notDue: sum("due"), later: sum("later"), decide: sum("decide"), out: sum("out"), law: law?.code ?? null, paidLate, overdue: items.reduce((n, i) => n + (i.late ? i.left : 0), 0), most: items.reduce((n, i) => n + (i.late?.most ?? 0), 0) };
}
