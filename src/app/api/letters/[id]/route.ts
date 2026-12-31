import { z } from "zod";
import { dollars } from "@/engine/money";
import { Day, type LetterRow } from "@/product/records";
import { api } from "@/server/api";
import { Oops } from "@/server/errors";

const day = Day.nullable().optional();
const Change = z.object({ body: z.string().trim().min(40, "The letter is almost empty").max(20_000).optional(), sent_on: day, tracking: z.string().trim().max(120).optional(), answered_on: day, answer_note: z.string().trim().max(2000).optional() });
export const GET = api(({ ws, params }) => { const l = ws.data.get<LetterRow>("letter", params.id!, "That letter"); return { letter: { ...l, schedule: JSON.parse(l.schedule) } }; });
export const PATCH = api(async ({ ws, params, body }) => {
  const old = ws.data.get<LetterRow>("letter", params.id!, "That letter"), given = await body(Change);
  if (given.body !== undefined && given.body !== old.body) {
    if (old.sent_on) throw new Oops(409, "This letter was sent, so its words are kept as they were. Make a new letter instead.");
    if (!given.body.includes(dollars(old.owed))) throw new Oops(400, `The letter must name the sum on its schedule, ${dollars(old.owed)}. To ask for another sum, change the claim and make a new letter.`);
  }
  const sent = given.sent_on === undefined ? old.sent_on : given.sent_on, answered = given.answered_on === undefined ? old.answered_on : given.answered_on;
  if (sent && sent < old.dated) throw new Oops(400, "The letter was made after that day.");
  if (answered && !sent) throw new Oops(400, "Enter the day the letter was sent first.");
  if (answered && answered < sent!) throw new Oops(400, "The answer can't come before the letter.");
  const l = ws.data.update<LetterRow>("letter", old.id, given);
  ws.record("letter.changed", old.dated, { sent_on: old.sent_on, answered_on: old.answered_on }, { sent_on: l.sent_on, answered_on: l.answered_on });
});
export const DELETE = api(({ ws, params }) => {
  const l = ws.data.get<LetterRow>("letter", params.id!, "That letter");
  if (l.sent_on) throw new Oops(409, "This letter was sent. Clear the day it was sent before you delete it.");
  ws.data.remove("letter", l.id); ws.record("letter.deleted", l.dated, { owed: l.owed });
});
