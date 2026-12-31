import { orderRows, OrderShape, principal, saveOrder } from "@/product/records";
import { api } from "@/server/api";
import { assertRoom } from "@/server/plans";

export const GET = api(({ ws, params }) => { principal(ws, params.id!); return { orders: orderRows(ws, params.id!) }; });
export const POST = api(async ({ ws, params, body }) => {
  const given = await body(OrderShape);
  principal(ws, params.id!); assertRoom(ws.id, "orders");
  const o = saveOrder(ws, params.id!, given);
  ws.record("order.added", o.no, undefined, given);
  return { order: { id: o.id, no: o.no } };
});
