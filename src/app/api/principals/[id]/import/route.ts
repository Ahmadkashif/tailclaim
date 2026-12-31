import { z } from "zod";
import { importOrders, importQuotes, ImportShape, principal } from "@/product/records";
import { api } from "@/server/api";
import { assertRoom } from "@/server/plans";

export const POST = api(async ({ ws, params, body }) => {
  const { kind, rows } = await body(ImportShape.extend({ kind: z.enum(["orders", "quotes"]) })), p = principal(ws, params.id!);
  const out = kind === "orders" ? importOrders(ws, p.id, rows, (adding) => { if (adding) assertRoom(ws.id, "orders", { adding }); }) : importQuotes(ws, p.id, rows);
  ws.record(`${kind}.imported`, p.name, undefined, { added: out.added, updated: out.updated, skipped: out.skipped.length });
  return out;
});
