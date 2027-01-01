import { addDays, monthEnd } from "./dates.ts";
import { percentOf, units } from "./money.ts";
import type { Order, Rate, Terms } from "./types.ts";

export const plain = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();

/** The rate that names the most: customer and product, then customer, then product, then everyone. Among equals, the one that began last. */
export function rateFor(terms: Terms, customer: string, product: string, date: string): Rate | null {
  const top = ratesFor(terms, customer, product, date);
  return top.length === 1 ? top[0]! : null;
}
/** None, one, or the rates that differ though they name the same and began on the same day. Then nobody can say which one counts. */
export function ratesFor(terms: Terms, customer: string, product: string, date: string): Rate[] {
  const fits = terms.rates.filter((r) => (!r.customer || plain(r.customer) === plain(customer)) && (!r.product || plain(r.product) === plain(product)) && (!r.from || date >= r.from) && (!r.to || date <= r.to));
  const rank = (r: Rate) => (r.customer ? 2 : 0) + (r.product ? 1 : 0);
  const [first, ...others] = fits.sort((a, b) => rank(b) - rank(a) || (b.from ?? "").localeCompare(a.from ?? "")), gives = (r: Rate) => JSON.stringify(r.tiers?.length ? r.tiers.map((t) => [t.upTo, t.pct]) : (r.pct ?? 0));
  return first ? [first, ...others.filter((r) => rank(r) === rank(first) && (r.from ?? "") === (first.from ?? "") && gives(r) !== gives(first))] : [];
}

const SCALE = 100 * 10_000;
/** Commission on the first `cents` of an order, before rounding, in cents times SCALE times SCALE. */
function raw(rate: Rate, cents: number, split: number): bigint {
  const s = BigInt(units(split));
  if (!rate.tiers?.length) return BigInt(cents) * BigInt(units(rate.pct ?? 0)) * s;
  let left = cents, from = 0, out = 0n;
  for (const t of rate.tiers) { const part = Math.min(left, t.upTo === null ? left : t.upTo - from); if (part <= 0) break; out += BigInt(part) * BigInt(units(t.pct)) * s; left -= part; from += part; }
  return out;
}
const round = (n: bigint) => { const low = BigInt(SCALE) * BigInt(SCALE), t = n < 0n ? -n : n, r = Number((t * 2n + low) / (low * 2n)); return n < 0n ? -r : r; };

/**
 * Commission on the part of an order from `before` to `before + amount`. Steps in a rate are filled by the order's own total,
 * so ten small shipments come to the same as one large one.
 */
export function commission(rate: Rate, amount: number, split: number, before = 0): number {
  if (!rate.tiers?.length) return percentOf(amount, rate.pct ?? 0, split);
  return round(raw(rate, Math.max(0, before + amount), split)) - round(raw(rate, Math.max(0, before), split));
}

/** One thing that earns commission: an order, or one shipment of it. */
export type Earning = {
  id: string; orderId: string; orderNo: string; invoice: string; customer: string; product: string; placed: string | null;
  sales: number; rate: Rate | null; split: number; commission: number;
  /** Rates that can't both count. Then `rate` is null until a person settles it. */
  clash: Rate[];
  /** Null while it has not happened yet. */
  earned: string | null; due: string | null; shipped: string | null; paidOn: string | null;
};

export const dueOn = (terms: Terms, earned: string) => (terms.pays ? addDays(terms.pays.from === "month-end" ? monthEnd(earned) : earned, terms.pays.days) : null);

/** Everything an order has earned or will earn. What has not shipped is one earning with no date. Shipments of one day stay in the order given. */
export function earnings(terms: Terms, o: Order): Earning[] {
  const split = o.split ?? terms.split, on = o.placed ?? o.shipments.map((s) => s.date).sort()[0] ?? "", rates = on ? ratesFor(terms, o.customer, o.product, on) : ratesFor({ ...terms, rates: terms.rates.filter((r) => !r.from && !r.to) }, o.customer, o.product, ""), rate = rates.length === 1 ? rates[0]! : null, clash = rates.length > 1 ? rates : [];
  const make = (id: string, sales: number, before: number, x: { invoice?: string; earned: string | null; shipped?: string | null; paidOn?: string | null }): Earning => ({
    id, orderId: o.id, orderNo: o.no, invoice: x.invoice ?? "", customer: o.customer, product: o.product, placed: o.placed, sales, rate, clash, split, commission: rate ? commission(rate, sales, split, before) : 0,
    earned: x.earned, due: x.earned && dueOn(terms, x.earned), shipped: x.shipped ?? null, paidOn: x.paidOn ?? null,
  });
  if (terms.earned === "booked") return o.cancelled ? [] : [make(`${o.id}:order`, o.amount, 0, { earned: o.placed })];
  let sent = 0;
  const out = [...o.shipments].sort((a, b) => a.date.localeCompare(b.date)).map((s) => {
    const e = make(`${o.id}:${s.id}`, s.amount, sent, { invoice: s.invoice, shipped: s.date, paidOn: s.paidOn ?? null, earned: terms.earned === "shipped" ? s.date : (s.paidOn ?? null) });
    sent += s.amount;
    return e;
  });
  // A return makes room again only if the goods are still on order, which nobody can tell from the sums. So only what never shipped is left.
  const gone = o.shipments.filter((s) => s.amount > 0).reduce((n, s) => n + s.amount, 0);
  if (!o.cancelled && o.amount > gone) out.push(make(`${o.id}:open`, o.amount - gone, sent, { earned: null }));
  return out;
}

