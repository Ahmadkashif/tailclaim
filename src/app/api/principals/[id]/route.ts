import { dropStatement } from "@/product/reading";
import { book, principal, PrincipalShape, savePrincipal, type StatementRow } from "@/product/records";
import { api } from "@/server/api";

export const GET = api(({ ws, params }) => {
  const b = book(ws, params.id!);
  return { principal: { id: b.p.id, name: b.p.name, address: b.p.address, contact: b.p.contact, agreement_date: b.p.agreement_date, ended_on: b.p.ended_on }, terms: b.terms, words: b.words, orders: b.orders, quotes: b.quotes, through: b.through, short: b.openShort, results: b.checked.results.map((r) => ({ id: r.earning.id, order: r.earning.orderNo, invoice: r.earning.invoice, commission: r.earning.commission, paid: r.paid, short: r.short, state: r.state, why: r.why, choice: b.said.get(r.earning.id)?.choice ?? null })), loose: b.checked.loose, names: b.names, taken_back: b.backSum, claim: b.claim && { owed: b.claim.owed, not_due: b.claim.notDue, later: b.claim.later, decide: b.claim.decide, out: b.claim.out, law: b.claim.law, overdue: b.claim.overdue, most: b.claim.most, paidLate: b.claim.paidLate, received: b.received, left: b.left, items: b.claim.items.map((i) => ({ id: i.result.earning.id, order: i.result.earning.orderNo, unpaid: i.unpaid, left: i.left, group: i.group, why: i.why, due: i.due, lawBy: i.lawBy, chosen: i.chosen })) } };
});
export const PATCH = api(async ({ ws, params, body }) => {
  const old = principal(ws, params.id!), p = savePrincipal(ws, await body(PrincipalShape), old.id);
  ws.record("principal.changed", p.name, { name: old.name, terms: old.terms, words: old.words }, { name: p.name, terms: p.terms, words: p.words });
  return { principal: { id: p.id, name: p.name } };
});
export const DELETE = api(({ ws, params }) => {
  const p = principal(ws, params.id!);
  for (const s of ws.data.list<StatementRow>("statement", { where: { principal_id: p.id }, limit: 100_000 })) dropStatement(ws, s.id);
  ws.data.remove("principal", p.id);
  ws.record("principal.deleted", p.name);
}, { owner: true });
