import { pdf, type Person, upload } from "./helpers";
import { ending, order, principal, quote } from "./made";

let n = 0;
// One principal for each person, because a trial has room for only a few.
const have = new WeakMap<Person, string>();
async function line(p: Person): Promise<string> { if (!have.has(p)) have.set(p, (await p.ok("POST", "/api/principals", principal("SECRET-A"))).principal.id); return have.get(p)!; }
async function ended(p: Person) { const id = await line(p); await p.ok("POST", `/api/principals/${id}/orders`, order(`SECRET-A ${++n}`)); await p.ok("PUT", `/api/principals/${id}/end`, ending); return id; }
const letter = async (p: Person): Promise<string> => (await p.ok("POST", `/api/principals/${await ended(p)}/letters`, { agency: "SECRET-A", signer: "SECRET-A" })).letter.id;

/**
 * One line for each address with an id in it. `make` creates the thing as its owner and returns its address.
 * The isolation test tries every method on it from another workspace. A route that is missing here fails the test.
 */
export const cases: Record<string, { make: (p: Person) => Promise<string>; change?: unknown }> = {
  "/api/files/[id]": { make: async (p) => `/api/files/${(await p.ok("POST", "/api/files", upload("secret.pdf", pdf))).file.id}` },
  "/api/principals/[id]": { make: async (p) => `/api/principals/${await line(p)}`, change: principal("stolen") },
  "/api/principals/[id]/end": { make: async (p) => `/api/principals/${await line(p)}/end`, change: ending },
  "/api/principals/[id]/orders": { make: async (p) => `/api/principals/${await line(p)}/orders`, change: order("stolen") },
  "/api/principals/[id]/quotes": { make: async (p) => `/api/principals/${await line(p)}/quotes`, change: quote },
  "/api/principals/[id]/import": { make: async (p) => `/api/principals/${await line(p)}/import`, change: { kind: "orders", rows: [{ order: "stolen", customer: "x", amount: "1" }] } },
  "/api/principals/[id]/statements": { make: async (p) => `/api/principals/${await line(p)}/statements`, change: { typed: true } },
  "/api/principals/[id]/decisions": { make: async (p) => `/api/principals/${await line(p)}/decisions`, change: { kind: "short", key: "stolen", choice: "settled" } },
  "/api/principals/[id]/payments": { make: async (p) => `/api/principals/${await line(p)}/payments`, change: { received_on: "2026-02-01", amount: 1 } },
  "/api/principals/[id]/letters": { make: async (p) => `/api/principals/${await line(p)}/letters`, change: { agency: "stolen", signer: "stolen" } },
  "/api/orders/[id]": { make: async (p) => `/api/orders/${(await p.ok("POST", `/api/principals/${await line(p)}/orders`, order(`SECRET-A ${++n}`))).order.id}`, change: order("stolen") },
  "/api/principals/[id]/names": { make: async (p) => `/api/principals/${await line(p)}/names`, change: { what: "customer", name: "stolen", same: false } },
  "/api/quotes/[id]": { make: async (p) => `/api/quotes/${(await p.ok("POST", `/api/principals/${await line(p)}/quotes`, { ...quote, no: `SECRET-A ${++n}` })).quote.id}`, change: { ...quote, no: "stolen" } },
  "/api/statements/[id]": { make: async (p) => `/api/statements/${(await p.ok("POST", `/api/principals/${await line(p)}/statements`, { typed: true })).statement.id}`, change: { through: "2026-01-31", total: null, lines: [{ commission: 1, sales: null, pct: null, customer: "stolen" }] } },
  "/api/payments/[id]": { make: async (p) => { const id = await ended(p); return `/api/payments/${(await p.ok("POST", `/api/principals/${id}/payments`, { received_on: "2026-02-01", amount: 100 })).payment.id}`; } },
  "/api/letters/[id]": { make: async (p) => `/api/letters/${await letter(p)}`, change: { answer_note: "stolen" } },
  "/api/letters/[id]/file": { make: async (p) => `/api/letters/${await letter(p)}/file?kind=letter` },
};

/** Routes that do not need a workspace. Everything else must answer 401 to a stranger. */
export const open = ["/api/auth/[...all]", "/api/health", "/api/sample", "/api/billing/webhook", "/api/contact"];
