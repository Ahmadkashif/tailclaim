import { book, PrincipalShape, type PrincipalRow, savePrincipal } from "@/product/records";
import { api } from "@/server/api";
import { assertRoom } from "@/server/plans";

export const GET = api(({ ws }) => ({ principals: ws.data.list<PrincipalRow>("principal", { order: "name", limit: 10_000 }).map((p) => { const b = book(ws, p.id); return { id: p.id, name: p.name, ended_on: p.ended_on, orders: b.orders.length, short: b.openShort, owed: b.claim?.owed ?? null, left: b.claim ? b.left : null }; }) }));
export const POST = api(async ({ ws, body }) => {
  const given = await body(PrincipalShape);
  assertRoom(ws.id, "principals");
  const p = savePrincipal(ws, given);
  ws.record("principal.added", p.name);
  return { principal: { id: p.id, name: p.name } };
});
