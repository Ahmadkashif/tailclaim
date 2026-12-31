import { commission, type Earning, plain, rateFor } from "./commission.ts";
import { dollars } from "./money.ts";
import type { Line, Terms } from "./types.ts";

export type Result = {
  earning: Earning; lines: Line[]; paid: number; short: number;
  state: "right" | "short" | "over" | "missing" | "not-due" | "waiting" | "no-rate";
  why: string[];
};
export type Loose = { line: Line; why: "no order" | "same line twice" | "taken back"; near: string[] };
export type Checked = { results: Result[]; loose: Loose[]; short: number; over: number };

const number = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "").replace(/^([a-z]*)0+(?=\w)/, "$1");
const same = (a: string, b: string) => !!a && !!b && number(a) === number(b);

/** The statement's lines beside what the agreement says. `through` is the last day the statements cover. */
export function check(earned: Earning[], lines: Line[], through: string): Checked {
  const taken = new Map<string, Line[]>(earned.map((e) => [e.id, []])), loose: Loose[] = [];
  const real = earned.filter((e) => e.earned || e.shipped), left: Line[] = [];
  const room = (e: Earning) => taken.get(e.id)!.length === 0;
  const give = (e: Earning, l: Line) => taken.get(e.id)!.push(l);
  const sameSales = (e: Earning, l: Line) => l.sales !== null && l.sales === e.sales, sign = (e: Earning, l: Line) => Math.sign(e.sales) === Math.sign(l.commission || l.sales || 1);
  // The surest matches go first, each over all lines, so a weak match can't take a line's true place.
  const ways: ((e: Earning, l: Line) => boolean)[] = [
    (e, l) => same(e.invoice, l.invoice) && sameSales(e, l),
    (e, l) => same(e.invoice, l.invoice) && sign(e, l),
    (e, l) => !l.invoice && same(e.orderNo, l.order) && sameSales(e, l),
    (e, l) => (!l.invoice || !e.invoice) && same(e.orderNo, l.order) && sign(e, l),
  ];
  let todo = [...lines].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  for (const way of ways) {
    const next: Line[] = [];
    for (const l of todo) { const e = real.find((x) => room(x) && way(x, l)); if (e) give(e, l); else next.push(l); }
    todo = next;
  }
  for (const l of todo) {
    const home = real.filter((e) => same(e.invoice, l.invoice) || (!l.invoice && same(e.orderNo, l.order))), e = home.find((x) => sign(x, l)) ?? home[0];
    const twin = e && taken.get(e.id)!.find((x) => x.commission === l.commission && x.sales === l.sales);
    if (e && twin) loose.push({ line: l, why: "same line twice", near: [e.id] });
    else if (e && l.commission < 0) loose.push({ line: l, why: "taken back", near: [e.id] });
    else if (e) give(e, l);
    else left.push(l);
  }
  for (const l of left) {
    const near = real.filter((e) => room(e) && plain(e.customer) === plain(l.customer) && (sameSales(e, l) || e.commission === l.commission)).map((e) => e.id);
    loose.push({ line: l, why: l.commission < 0 ? "taken back" : "no order", near });
  }
  const results = earned.map((e): Result => {
    const ls = taken.get(e.id)!, paid = ls.reduce((n, l) => n + l.commission, 0), short = e.commission - paid;
    if (!e.rate) return { earning: e, lines: ls, paid, short: 0, state: "no-rate", why: ["The agreement has no rate for this customer, product and date."] };
    if (ls.length) return { earning: e, lines: ls, paid, short, state: short === 0 ? "right" : short > 0 ? "short" : "over", why: short === 0 ? [] : reasons(e, ls, paid) };
    if (!e.earned) return { earning: e, lines: ls, paid, short: 0, state: "waiting", why: [e.shipped ? "Shipped, but we don't have the day the customer paid." : "Not shipped yet."] };
    const late = e.due ? e.due <= through : e.earned <= through;
    return { earning: e, lines: ls, paid, short: late ? short : 0, state: late ? "missing" : "not-due", why: [late ? "It is on no statement up to this one." : `Payment is due on ${e.due ?? "a day the agreement does not name"}.`] };
  });
  return { results, loose, short: sum(results.filter((r) => r.state === "short" || r.state === "missing")), over: -sum(results.filter((r) => r.state === "over")) };
}
const sum = (rs: Result[]) => rs.reduce((n, r) => n + r.short, 0);

/** What differs between the line and the agreement, said only when the figures show it. */
function reasons(e: Earning, ls: Line[], paid: number): string[] {
  const out: string[] = [], known = ls.every((l) => l.sales !== null), sales = ls.reduce((n, l) => n + (l.sales ?? 0), 0);
  if (known && sales !== e.sales) out.push(`The statement counts ${dollars(sales)} of sales. The order shows ${dollars(e.sales)}.`);
  const flat = e.rate?.tiers?.length ? null : (e.rate?.pct ?? null);
  if (known && sales && flat !== null) {
    const got = (paid / sales) * 100, want = (flat * e.split) / 100;
    if (Math.abs(got - want) > Math.max(0.005, (0.6 / Math.abs(sales)) * 100)) {
      const extra = e.split === 100 && Math.abs(got - want / 2) < 0.005 ? " That is half, as if it was split with another agency." : e.split < 100 && Math.abs(got - (want * (100 - e.split)) / 100) < 0.005 ? " It looks as if the split was taken twice." : "";
      out.push(`It was paid at ${trim(got)}%. The agreement gives ${trim(flat)}%${e.split === 100 ? "" : `, of which your part is ${trim(e.split)}%, so ${trim(want)}%`}.${extra}`);
    }
  }
  return out.length ? out : ["The amounts differ, and the statement does not show why."];
}
const trim = (n: number) => String(Math.round(n * 100) / 100);

/** A line with no order on file can still be checked against the rate: its own sales times the agreement's percent. */
export function alone(terms: Terms, l: Line): { want: number; pct: number; short: number } | null {
  if (l.sales === null) return null;
  const rate = rateFor(terms, l.customer, "", l.date);
  if (!rate || rate.tiers?.length) return null;
  const want = commission(rate, l.sales, terms.split);
  return { want, pct: rate.pct ?? 0, short: want - l.commission };
}
