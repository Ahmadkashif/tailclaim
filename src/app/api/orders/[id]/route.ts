import { type OrderRow, OrderShape, saveOrder, type ShipmentRow } from "@/product/records";
import { api } from "@/server/api";

const found = (ws: Parameters<Parameters<typeof api>[0]>[0]["ws"], id: string) => { const order = ws.data.get<OrderRow>("sales_order", id, "That order"); return { order, shipments: ws.data.list<ShipmentRow>("shipment", { where: { order_id: id }, order: "shipped_on", limit: 1000 }) }; };
export const GET = api(({ ws, params }) => found(ws, params.id!));
export const PATCH = api(async ({ ws, params, body }) => {
  const old = found(ws, params.id!), given = await body(OrderShape);
  saveOrder(ws, old.order.principal_id, given, old.order.id);
  ws.record("order.changed", old.order.no, old, given);
});
export const DELETE = api(({ ws, params }) => {
  const old = found(ws, params.id!);
  ws.data.remove("sales_order", old.order.id);
  ws.record("order.deleted", old.order.no, old);
});
