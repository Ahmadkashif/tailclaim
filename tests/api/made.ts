/** Made-up input for the tests. */
export const terms = { rates: [{ pct: 5 }], split: 100, earned: "shipped", pays: { days: 30, from: "month-end" }, tail: { orders: "all" } };
export const principal = (name: string, more: object = {}) => ({ name, terms, ...more });
export const order = (no: string, more: object = {}) => ({ no, customer: "Birch Supply", placed_on: "2026-01-10", amount: 100_000, shipments: [{ shipped_on: "2026-02-05", invoice: `I-${no}`, amount: 100_000 }], ...more });
export const quote = { no: "Q-1", customer: "SECRET-A", quoted_on: "2026-01-02", amount: 50_000 };
export const ending = { ended_on: "2026-01-31", ended_by: "principal", notice_on: null, notice_end: null, handled_money: false, law_state: null, law_fits: false };
