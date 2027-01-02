import { commission, type Earning, nearFor, nearWords, plain, rateFor } from "./commission.ts";
import { dollars } from "./money.ts";
import { counted, sameDays, together, ways } from "./same-day.ts";
import type { Line, Rate, Terms } from "./types.ts";

export type Result = {
  earning: Earning; lines: Line[]; paid: number; short: number;
  state: "right" | "short" | "over" | "missing" | "not-due" | "waiting" | "no-rate";
  why: string[];
};
export type Loose = { line: Line; why: "no order" | "same line twice" | "taken back" | "twice, then back"; near: string[] };
export type Checked = { results: Result[]; loose: Loose[]; short: number; over: number };

const number = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "").replace(/^([a-z]*)0+(?=\w)/, "$1");
const same = (a: string, b: string) => !!a && !!b && number(a) === number(b);

type Match = { taken: Map<string, Line[]>; loose: Loose[]; left: Line[] };
/** Which line pays for what. Earnings and lines that fit equally well are taken in the order given. */
function match(earned: Earning[], lines: Line[]): Match {
  const taken = new Map<string, Line[]>(earned.map((e) => [e.id, []])), loose: Loose[] = [];
  const real = earned.filter((e) => e.earned || e.shipped), left: Line[] = [];
  const room = (e: Earning) => taken.get(e.id)!.length === 0;
  const give = (e: Earning, l: Line) => taken.get(e.id)!.push(l);
  const sign = (e: Earning, l: Line) => Math.sign(e.sales) === Math.sign(l.commission || l.sales || 1);
  // The surest matches go first, each over all lines, so a weak match can't take a line's true place.
  const ways: ((e: Earning, l: Line) => boolean)[] = [
    (e, l) => same(e.invoice, l.invoice) && sameSales(e, l),
    (e, l) => same(e.invoice, l.invoice) && sign(e, l),
    (e, l) => !l.invoice && same(e.orderNo, l.order) && sameSales(e, l),
    (e, l) => (!l.invoice || !e.invoice) && same(e.orderNo, l.order) && sign(e, l),
  ];
  let todo = lines;
  for (const way of ways) {
    const next: Line[] = [];
    for (const l of todo) { const e = real.find((x) => room(x) && way(x, l)); if (e) give(e, l); else next.push(l); }
    todo = next;
  }
  for (const l of todo) {
    const home = real.filter((e) => same(e.invoice, l.invoice) || (!l.invoice && same(e.orderNo, l.order)) || (l.commission < 0 && !e.invoice && same(e.orderNo, l.order))), on = (e: Earning) => taken.get(e.id)!;
    /** How often the amount was paid and not taken back again. */
    const held = (e: Earning, sum: number) => on(e).filter((x) => x.commission === sum).length - on(e).filter((x) => x.commission === -sum).length;
    if (l.commission < 0) {
      // Money taken back is money not received. Only a line that was paid twice by mistake may go without a loss.
      const extra = loose.find((x) => x.why === "same line twice" && x.line.commission === -l.commission && home.some((e) => e.id === x.near[0]));
      const e = home.find((x) => held(x, -l.commission) > 0) ?? home.find((x) => sign(x, l)) ?? home[0];
      if (extra) { extra.why = "twice, then back"; loose.push({ line: l, why: "twice, then back", near: extra.near }); } else if (e) give(e, l); else left.push(l);
      continue;
    }
    const e = home.find((x) => sign(x, l)) ?? home[0];
    if (e && on(e).some((x) => x.sales === l.sales) && held(e, l.commission) > 0) loose.push({ line: l, why: "same line twice", near: [e.id] });
    else if (e) give(e, l);
    else left.push(l);
  }
  return { taken, loose, left };
}
const sameSales = (e: Earning, l: Line) => l.sales !== null && l.sales === e.sales;
const payable = (e: Earning, through: string) => !!e.earned && (e.due ?? e.earned) <= through;

function judge(e: Earning, ls: Line[], through: string): Result {
  const paid = ls.reduce((n, l) => n + l.commission, 0), short = e.commission - paid;
  if (!e.rate) return { earning: e, lines: ls, paid, short: 0, state: "no-rate", why: [e.near ? nearWords(e.near) : e.clash.length ? `The agreement has ${e.clash.length === 2 ? "two" : e.clash.length} rates for this sale that begin on the same day: ${e.clash.map(rateWords).join(" and ")}. Settle which one counts first.` : "The agreement has no rate for this customer, product and date."] };
  if (ls.length) return { earning: e, lines: ls, paid, short, state: short === 0 ? "right" : short > 0 ? "short" : "over", why: short === 0 ? [] : why(e, ls, short) };
  if (!e.earned) return { earning: e, lines: ls, paid, short: 0, state: "waiting", why: [e.shipped ? "Shipped, but we don't have the day the customer paid." : "Not shipped yet."] };
  const late = payable(e, through);
  return { earning: e, lines: ls, paid, short: late ? short : 0, state: late ? "missing" : "not-due", why: [late ? "It is on no statement up to this one." : `Payment is due on ${e.due ?? "a day the agreement does not name"}.`] };
}

/** What was taken back comes first, and then what was wrong with the payment itself. */
function why(e: Earning, ls: Line[], short: number): string[] {
  const back = e.commission >= 0 && short > 0 ? ls.filter((l) => l.commission < 0) : [], rest = ls.filter((l) => !back.includes(l)), paid = rest.reduce((n, l) => n + l.commission, 0);
  return [...(back.length ? [`${dollars(-back.reduce((n, l) => n + l.commission, 0))} of commission was taken back, and no return on the order explains it.`] : []), ...(paid === e.commission ? [] : rest.length ? reasons(e, rest, paid) : ["No statement shows it as paid."])];
}

/** The statement's lines beside what the agreement says. `through` is the last day the statements cover. Lines of one day stay in the order given. */
export function check(earned: Earning[], lines: Line[], through: string): Checked {
  const todo = [...lines].sort((a, b) => a.date.localeCompare(b.date)), place = new Map(todo.map((l, i) => [l, i])), all = match(earned, todo);
  const results = new Map(earned.map((e) => [e.id, judge(e, all.taken.get(e.id)!, through)])), orders = new Map<string, Earning[]>();
  for (const e of earned) { const have = orders.get(e.orderId); if (have) have.push(e); else orders.set(e.orderId, [e]); }
  for (const es of orders.values()) if (es[0]!.rate) sameDays(es).reduce((now, day) => settle(now, day.map((e) => e.id)), es);

  /** Takes the way of counting one day's shipments that leaves the least to ask for. Nothing changes when every way comes to the same. */
  function settle(es: Earning[], ids: string[]): Earning[] {
    const on = new Set(ids), own = new Set(es.map((e) => e.id));
    if (ids.every((id) => results.get(id)!.state === "right")) return es;
    const near = (l: Line) => es.some((e) => same(e.orderNo, l.order)), here = (x: Loose) => own.has(x.near[0]!);
    const mine = [...es.flatMap((e) => all.taken.get(e.id)!), ...all.loose.filter(here).map((x) => x.line), ...all.left.filter(near)].sort((a, b) => place.get(a)! - place.get(b)!);
    let best: { at: number[]; es: Earning[]; m: Match; rs: Result[] } | null = null, first = "", differs = false;
    for (const way of ways(es.filter((e) => on.has(e.id)), (e) => payable(e, through))) {
      const now = counted(es, way), m = match(now, mine), rs = now.map((e) => judge(e, m.taken.get(e.id)!, through)), day = rs.filter((r) => on.has(r.earning.id));
      const sums = JSON.stringify(ids.map((id) => { const r = day.find((x) => x.earning.id === id)!; return [r.earning.commission, r.paid]; }));
      first ||= sums; differs ||= sums !== first;
      const moved = together(day), sum = (s: 1 | -1) => day.reduce((n, r) => n + Math.max(0, r.state === "no-rate" ? 0 : s * r.short), 0), at = [sum(1), sum(-1), m.loose.length + m.left.length, moved];
      const i = best ? at.findIndex((n, k) => n !== best!.at[k]) : 0;
      if (i >= 0 && (!best || at[i]! < best.at[i]!)) best = { at, es: now, m, rs };
      if (differs && best!.at.every((n) => n === 0)) break;
    }
    if (!differs || !best) return es;
    const fine = best.at[0] === 0 && best.at[1] === 0;
    for (const r of best.rs) {
      all.taken.set(r.earning.id, r.lines);
      if (!on.has(r.earning.id)) { if (results.get(r.earning.id)!.lines.some((l, i) => l !== r.lines[i]) || results.get(r.earning.id)!.lines.length !== r.lines.length) results.set(r.earning.id, r); continue; }
      const open = r.state === "short" || r.state === "missing";
      if (open || r.state === "right") r.why = [...r.why, `Other parts of this order shipped on the same day, and nobody can tell which was counted first.${open ? " This is what is short whichever came first." : fine ? " Together they come out right." : ""}`];
      results.set(r.earning.id, r);
    }
    all.loose = [...all.loose.filter((x) => !here(x)), ...best.m.loose]; all.left = [...all.left.filter((l) => !near(l)), ...best.m.left];
    return best.es;
  }

  const order = (a: Line, b: Line) => place.get(a)! - place.get(b)!, done = earned.map((e) => results.get(e.id)!), real = done.map((r) => r.earning).filter((e) => e.earned || e.shipped);
  const loose = all.loose.sort((a, b) => order(a.line, b.line));
  for (const l of all.left.sort(order)) {
    const near = real.filter((e) => plain(e.customer) === plain(l.customer) && (l.commission < 0 ? results.get(e.id)!.paid === -l.commission : !results.get(e.id)!.lines.length && (sameSales(e, l) || e.commission === l.commission))).map((e) => e.id);
    loose.push({ line: l, why: l.commission < 0 ? "taken back" : "no order", near });
  }
  return { results: done, loose, short: sum(done.filter((r) => r.state === "short" || r.state === "missing")), over: 0 - sum(done.filter((r) => r.state === "over")) };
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
/** A rate in a few words: 5%, or its steps. */
export const rateWords = (r: Rate) => (r.tiers?.length ? r.tiers.map((t) => `${trim(t.pct)}%${t.upTo === null ? " above" : ` to ${dollars(t.upTo)}`}`).join(", ") : `${Math.round((r.pct ?? 0) * 10_000) / 10_000}%`);
const trim = (n: number) => String(Math.round(n * 100) / 100);

/** A line with no order on file can still be checked against the rate: its own sales times the agreement's percent. */
export function alone(terms: Terms, l: Line): { want: number; pct: number; short: number } | null {
  if (l.sales === null || nearFor(terms, l.customer, "", l.date)) return null;
  const rate = rateFor(terms, l.customer, "", l.date);
  if (!rate || rate.tiers?.length) return null;
  const want = commission(rate, l.sales, terms.split);
  return { want, pct: rate.pct ?? 0, short: want - l.commission };
}
