import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { db } from "@/server/db";
import { join, type Person, signUp, upload } from "./helpers";
import { ending, order, principal } from "./made";

const team = async () => { const o = await signUp(); return { o, m: await join(o) }; };
const nameOf = (p: Person) => p.email.split("@")[0];
const logged = (p: Person, action: string) => JSON.parse((db().prepare("select before from audit where workspace_id = ? and action = ? order by id desc").get(p.ws, action) as { before: string | null }).before ?? "null");
async function refused(m: Person, url: string, why: string) {
  const r = await m.call("DELETE", url);
  expect([url, r.status, (await r.json()).error]).toEqual([url, 403, expect.stringMatching(new RegExp(`^${why} Only an owner can delete it\\. Ask person\\d+\\.$`))]);
}
const CHECKED = "This statement was checked\\.", SENT = "This letter was marked as sent\\.";
const first = { through: "2026-01-31", total: 1000, lines: [{ order_no: "O-1", invoice: "I-O-1", customer: "Birch Supply", invoice_date: null, commission: 1000, sales: 20000, pct: 5 }] };

/** A line with one order and one statement that nobody checked yet. */
async function line(p: Person) {
  const at = `/api/principals/${(await p.ok("POST", "/api/principals", principal("Mill Co"))).principal.id}`; await p.ok("POST", `${at}/orders`, order("O-1"));
  const id = (await p.ok("POST", `${at}/statements`, upload("jan.csv", "Order,Invoice,Customer,Sales,Commission\nO-1,I-O-1,Birch Supply,1000.00,10.00\n", "text/csv"))).statement.id as string;
  return { at, id, statement: `/api/statements/${id}` };
}
/** A letter that was made and not sent, with the day it was made. */
async function letter(p: Person, at: string) {
  await p.ok("PUT", `${at}/end`, ending); const id = (await p.ok("POST", `${at}/letters`, { agency: "Rep Co", signer: "Ann Rep" })).letter.id as string, url = `/api/letters/${id}`, l = (await p.ok("GET", url)).letter as { dated: string; body: string };
  return { id, url, ...l };
}

test("a member can delete a statement nobody checked and a letter nobody sent", async () => {
  const { m } = await team(), l = await line(m), x = await letter(m, l.at); await m.ok("DELETE", l.statement); await m.ok("DELETE", x.url);
});
test("a checked statement can only be deleted by an owner, and the history keeps its lines", async () => {
  const { o, m } = await team(), l = await line(m); await m.ok("PUT", l.statement, first);
  await refused(m, l.statement, CHECKED); await o.ok("DELETE", l.statement);
  expect(logged(o, "statement.deleted")).toMatchObject({ file_name: "jan.csv", through: "2026-01-31", total: 1000, checked_by: nameOf(m), lines: first.lines });
});
test("saving other lines over a checked statement keeps the earlier ones, with who and when", async () => {
  const { o, m } = await team(), l = await line(o); await o.ok("PUT", l.statement, first); const at = db().prepare("select checked_at from statement where id = ?").get(l.id) as { checked_at: string };
  await m.ok("PUT", l.statement, { ...first, total: 1, lines: [{ commission: 1, sales: null, pct: null, customer: "Nobody", invoice_date: null }] });
  const kept = db().prepare("select through, total, lines, checked_by, checked_at, changed_by from checked_statement where statement_id = ?").all(l.id) as { lines: string }[];
  expect(kept.map((k) => ({ ...k, lines: JSON.parse(k.lines) }))).toEqual([{ through: "2026-01-31", total: 1000, lines: first.lines, checked_by: nameOf(o), checked_at: at.checked_at, changed_by: nameOf(m) }]);
  await m.ok("PUT", l.statement, { ...first, total: 1, lines: [{ commission: 1, sales: null, pct: null, customer: "Nobody", invoice_date: null }] });
  expect(db().prepare("select count(*) n from checked_statement where statement_id = ?").get(l.id)).toEqual({ n: 1 });
});
test("a letter that was sent can only be deleted by an owner, also after the day is cleared", async () => {
  const { o, m } = await team(), x = await letter(m, (await line(m)).at); await m.ok("PATCH", x.url, { sent_on: x.dated }); await refused(m, x.url, SENT);
  await m.ok("PATCH", x.url, { sent_on: null }); await refused(m, x.url, SENT); await o.ok("DELETE", x.url); expect(logged(o, "letter.deleted").body).toBe(x.body);
});
test("the words that were sent stay when the day is cleared, and old tracking numbers and answers stay in the history", async () => {
  const { o, m } = await team(), x = await letter(m, (await line(m)).at); await m.ok("PATCH", x.url, { sent_on: x.dated, tracking: "RR-22", answered_on: x.dated, answer_note: "They will pay in May" });
  await m.ok("PATCH", x.url, { tracking: "RR-23", answer_note: "" }); expect(logged(o, "letter.changed")).toMatchObject({ tracking: "RR-22", answer_note: "They will pay in May" });
  await o.ok("PATCH", x.url, { sent_on: null, answered_on: null }); await m.ok("PATCH", x.url, { body: `${x.body}\n\nOther words.` });
  expect(db().prepare("select body, sent_on, tracking, answered_on, answer_note, back_by from sent_letter where letter_id = ?").all(x.id)).toEqual([{ body: x.body, sent_on: x.dated, tracking: "RR-23", answered_on: x.dated, answer_note: "", back_by: nameOf(o) }]);
});
test("a note on a decision stays in the history when the decision is changed or taken back", async () => {
  const { o, m } = await team(), l = await line(o), key = (await o.ok("GET", l.at)).results[0].id; await o.ok("PUT", `${l.at}/decisions`, { kind: "short", key, choice: "asked", note: "Phoned Jo" });
  await m.ok("PUT", `${l.at}/decisions`, { kind: "short", key, choice: "settled", note: "" }); expect(logged(o, "short.settled")).toMatchObject({ choice: "asked", note: "Phoned Jo", by: nameOf(o) });
  await m.ok("PUT", `${l.at}/decisions`, { kind: "short", key, choice: null, note: "" }); expect(logged(o, "short.undone")).toMatchObject({ choice: "settled", by: nameOf(m) });
});
test("records finished before this change get the mark too", async () => {
  const { m } = await team(), l = await line(m), free = (await m.ok("POST", `${l.at}/statements`, { typed: true })).statement.id, x = await letter(m, l.at), d = db(); await m.ok("PUT", l.statement, first); await m.ok("PATCH", x.url, { sent_on: x.dated });
  for (const t of ["statement_checked", "statement_added", "letter_sent", "letter_added"]) d.exec(`drop trigger ${t}`);
  d.exec("drop table checked_statement; drop table sent_letter; alter table statement drop column finished_at; alter table letter drop column finished_at");
  d.exec(readFileSync("migrations/0101_finished.sql", "utf8")); await refused(m, l.statement, CHECKED); await refused(m, x.url, SENT); await m.ok("DELETE", `/api/statements/${free}`);
});
