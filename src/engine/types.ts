export type Tier = { upTo: number | null; pct: number };
/** A rate for some of the sales. Blank customer or product means all of them. */
export type Rate = { customer?: string; product?: string; from?: string; to?: string; pct?: number; tiers?: Tier[] };
/** Somebody said whether a name on an order is the one the agreement means. `as` null: it is somebody else. */
export type Settled = { what: "customer" | "product"; name: string; as: string | null };
export type Terms = {
  rates: Rate[];
  names?: Settled[];
  /** The agency's part when it shares commission, in percent. An order can have its own. */
  split: number;
  earned: "booked" | "shipped" | "paid";
  /** When the principal pays, counted from the day it was earned or from the end of that month. Null: the agreement does not say. */
  pays: { days: number; from: "day" | "month-end" } | null;
  tail: {
    /** What the agreement says about orders placed before the end. */
    orders: "all" | "shipped-within" | "none" | "silent";
    shipDays?: number;
    /** Quotes given before the end that become orders within so many days. */
    quoteDays?: number;
  };
};
export type Shipment = { id: string; date: string; invoice: string; amount: number; paidOn?: string | null };
export type Order = { id: string; no: string; customer: string; product: string; placed: string | null; amount: number; split?: number | null; cancelled?: string | null; quote?: string | null; shipments: Shipment[] };
export type Quote = { id: string; no: string; customer: string; product: string; date: string; amount: number };
export type Line = { id: string; date: string; order: string; invoice: string; customer: string; sales: number | null; pct: number | null; commission: number };
