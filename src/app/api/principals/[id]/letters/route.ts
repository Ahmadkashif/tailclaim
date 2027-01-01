import { z } from "zod";
import { dollars } from "@/engine/money";
import { letterBody, scheduleOf } from "@/product/letters";
import { book, type LetterRow } from "@/product/records";
import { api } from "@/server/api";
import { Oops } from "@/server/errors";
import { today } from "@/server/zone";

const Letter = z.object({ agency: z.string().trim().min(1, "Give your agency's name").max(160), signer: z.string().trim().min(1, "Give the name of the person who signs").max(160) });
export const POST = api(async ({ ws, params, body }) => {
  const x = await body(Letter), b = book(ws, params.id!);
  if (!b.claim) throw new Oops(400, "Enter the day the line ended first.");
  if (b.left <= 0) throw new Oops(409, b.claim.decide ? "Nothing is counted as owed yet. Decide the open orders first." : "Nothing is owed now, so there is nothing to ask for.");
  const dated = today(ws);
  const l = ws.data.insert<LetterRow>("letter", { principal_id: b.p.id, dated, body: letterBody(b, { ...x, dated }), schedule: scheduleOf(b, x.agency), owed: b.left });
  ws.record("letter.made", b.p.name, undefined, { owed: dollars(b.left) });
  return { letter: { id: l.id } };
});
