import { decide, DecideShape } from "@/product/records";
import { api } from "@/server/api";

export const PUT = api(async ({ ws, params, body }) => {
  const d = await body(DecideShape), r = decide(ws, params.id!, d, ws.user.name);
  ws.record(d.choice ? `${d.kind}.${d.choice}` : `${d.kind}.undone`, `Order ${r.earning.orderNo}${r.earning.invoice ? `, invoice ${r.earning.invoice}` : ""}`, undefined, d.note ? { note: d.note } : undefined);
});
