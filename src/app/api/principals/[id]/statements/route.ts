import { z } from "zod";
import { addStatement, pasteStatement } from "@/product/reading";
import { principal, type StatementRow } from "@/product/records";
import { api, form } from "@/server/api";
import { Oops } from "@/server/errors";

/** A file, pasted rows, or an empty one to type in. */
export const POST = api(async ({ ws, params, req, body }) => {
  const p = principal(ws, params.id!);
  let s: StatementRow;
  if ((req.headers.get("content-type") ?? "").startsWith("multipart/form-data")) {
    const file = (await form(req)).get("file");
    if (!(file instanceof File) || !file.name) throw new Oops(400, "Choose a file first.");
    s = await addStatement(ws, p.id, file);
  } else {
    const x = await body(z.object({ text: z.string().max(1_000_000).optional(), typed: z.literal(true).optional() }));
    if (!x.typed && !x.text?.trim()) throw new Oops(400, "Paste some rows first.");
    s = x.typed ? ws.data.insert<StatementRow>("statement", { principal_id: p.id, state: "draft", how: "typed", file_name: "Typed in" }) : pasteStatement(ws, p.id, x.text!);
  }
  ws.record("statement.added", `${p.name}: ${s.file_name}`);
  return { statement: { id: s.id, how: s.how, file_name: s.file_name } };
});
