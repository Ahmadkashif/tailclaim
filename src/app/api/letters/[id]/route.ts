import { z } from "zod";
import { addDays } from "@/engine/dates";
import { dollars } from "@/engine/money";
import { assertCanDelete } from "@/product/finished";
import { WHY } from "@/product/kept";
import { Day, type LetterRow } from "@/product/records";
import { api } from "@/server/api";
import { db } from "@/server/db";
import { Oops } from "@/server/errors";
import { today } from "@/server/zone";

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
  // After a move to a zone further west, the day before it can be tomorrow here. Today is then taken. Further ahead it was typed in, and the order holds. A day that stays as it was is not checked again.
  const now = today(ws), newSent = sent !== old.sent_on, newAnswer = answered !== old.answered_on, early = (day: string, first: string) => day < first && !(day === now && first <= addDays(now, 1));
  if (sent && newSent && early(sent, old.dated)) throw new Oops(400, "The letter was made after that day.");
  if (answered && !sent) throw new Oops(400, "Enter the day the letter was sent first.");
  if (answered && (newSent || newAnswer) && early(answered, sent!)) throw new Oops(400, "The answer can't come before the letter.");
  const dates = (l: LetterRow) => ({ sent_on: l.sent_on, tracking: l.tracking, answered_on: l.answered_on, answer_note: l.answer_note });
  db().transaction(() => {
    const l = ws.data.update<LetterRow>("letter", old.id, given);
    if (old.sent_on && !l.sent_on) ws.data.insert("sent_letter", { letter_id: old.id, body: old.body, ...dates(old), back_by: ws.user.name });
    ws.record("letter.changed", old.dated, dates(old), dates(l));
  })();
});
export const DELETE = api(({ ws, params }) => {
  const l = ws.data.get<LetterRow>("letter", params.id!, "That letter"); assertCanDelete(ws, l, WHY.letter);
  if (l.sent_on) throw new Oops(409, "This letter was sent. Clear the day it was sent before you delete it.");
  ws.data.remove("letter", l.id); ws.record("letter.deleted", l.dated, { owed: l.owed, body: l.body, tracking: l.tracking, answer_note: l.answer_note });
});
