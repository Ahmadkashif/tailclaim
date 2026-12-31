import { type QuoteRow, QuoteShape } from "@/product/records";
import { api } from "@/server/api";
import { Oops } from "@/server/errors";

export const PATCH = api(async ({ ws, params, body }) => {
  const old = ws.data.get<QuoteRow>("quote", params.id!, "That quote"), q = await body(QuoteShape);
  const twin = ws.data.list<QuoteRow>("quote", { where: { principal_id: old.principal_id, no: q.no }, limit: 1 })[0];
  if (twin && twin.id !== old.id) throw new Oops(409, `Quote ${q.no} is already here.`, "same_quote");
  ws.data.update("quote", old.id, q);
  ws.record("quote.changed", q.no, old, q);
});
export const DELETE = api(({ ws, params }) => { const q = ws.data.remove<QuoteRow>("quote", params.id!, "That quote"); ws.record("quote.deleted", q.no, q); });
