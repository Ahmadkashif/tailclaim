import { principal, QuoteShape } from "@/product/records";
import { api } from "@/server/api";
import { Oops } from "@/server/errors";

export const POST = api(async ({ ws, params, body }) => {
  const q = await body(QuoteShape); principal(ws, params.id!);
  if (ws.data.list("quote", { where: { principal_id: params.id, no: q.no }, limit: 1 })[0]) throw new Oops(409, `Quote ${q.no} is already here.`, "same_quote");
  const row = ws.data.insert<{ id: string }>("quote", { ...q, principal_id: params.id });
  ws.record("quote.added", q.no, undefined, q);
  return { quote: { id: row.id } };
});
