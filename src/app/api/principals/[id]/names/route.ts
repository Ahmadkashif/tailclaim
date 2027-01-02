import { NameShape, settleName } from "@/product/records";
import { api } from "@/server/api";

export const PUT = api(async ({ ws, params, body }) => {
  const v = await body(NameShape), p = settleName(ws, params.id!, v);
  ws.record(v.same === null ? "name.undone" : v.same ? "name.same" : "name.other", `${p.name}: ${v.name}${v.same ? ` and ${v.as}` : ""}`);
});
