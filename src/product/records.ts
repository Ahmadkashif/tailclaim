import { randomUUID } from "node:crypto";
import { z } from "zod";
import { alone, check, rateWords } from "../engine/check.ts";
import { claim, type Choices } from "../engine/claim.ts";
import { earnings, type Near, nearFor, plain } from "../engine/commission.ts";
import { daysBetween, isDay } from "../engine/dates.ts";
import { laws } from "../engine/law.ts";
import { cents } from "../engine/money.ts";
import { type Columns, dayOf, type Field, pctOf } from "../engine/read/table.ts";
import type { Grid } from "../engine/read/types.ts";
import type { Line, Order, Quote, Terms } from "../engine/types.ts";
import { db } from "../server/db.ts";
import { Oops } from "../server/errors.ts";
import type { Scoped } from "../server/scoped.ts";
import { today } from "../server/zone.ts";
import type { Finished } from "./finished.ts";
import { plainLines } from "./kept.ts";

export type PrincipalRow = { id: string; name: string; address: string; contact: string; terms: string; words: string; agreement_date: string | null; ended_on: string | null; ended_by: "principal" | "agency" | null; notice_on: string | null; notice_end: string | null; handled_money: number; law_state: string | null; law_fits: number; law_by: string; created_at: string };
export type OrderRow = { id: string; principal_id: string; no: string; customer: string; product: string; placed_on: string | null; amount: number; split: number | null; cancelled_on: string | null; quote_no: string | null; note: string };
export type ShipmentRow = { id: string; order_id: string; shipped_on: string; invoice: string; amount: number; paid_on: string | null };
export type QuoteRow = { id: string; principal_id: string; no: string; customer: string; product: string; quoted_on: string; amount: number };
export type StatementRow = { id: string; principal_id: string; state: "draft" | "checked"; how: "text" | "picture" | "table" | "typed"; file_id: string | null; file_name: string; through: string | null; total: number | null; grid: string; columns: string; pages: string; checked_by: string; checked_at: string | null; created_at: string } & Finished;
export type LineRow = { id: string; statement_id: string; position: number; order_no: string; invoice: string; customer: string; invoice_date: string | null; sales: number | null; pct: number | null; commission: number };
export type DecisionRow = { id: string; kind: "short" | "claim"; key: string; choice: "asked" | "settled" | "dropped" | "in" | "out"; note: string; by_name: string; updated_at: string };
export type PaymentRow = { id: string; principal_id: string; received_on: string; amount: number; note: string };
export type LetterRow = { id: string; principal_id: string; dated: string; body: string; schedule: string; owed: number; sent_on: string | null; tracking: string; answered_on: string | null; answer_note: string; created_at: string } & Finished;
export type StoredPage = { width: number; height: number; file: string | null };
export type StoredGrid = Grid & { head: number; sure: boolean; unsure: string[] };
export type Words = Partial<Record<"rates" | "split" | "earned" | "pays" | "tail" | "quotes", string>>;
type W = { id: string; data: Scoped };
const ALL = 1_000_000;

export const Day = z.string().refine(isDay, "Give a full date");
const day = Day.nullish().or(z.literal("").transform(() => null)).transform((d) => d ?? null);
const Pct = z.number().min(0, "Can't be below 0%").max(100, "Can't be over 100%").refine((n) => Math.abs(n * 10_000 - Math.round(n * 10_000)) < 1e-6, "Use at most four decimals");
const Cents = z.number().int().min(-1e13).max(1e13);
const text = (max: number) => z.string().trim().max(max);
const RateShape = z.object({
  customer: text(200).optional(), product: text(200).optional(), from: Day.optional(), to: Day.optional(), pct: Pct.optional(),
  tiers: z.array(z.object({ upTo: Cents.positive().nullable(), pct: Pct })).max(12).optional(),
}).superRefine((r, x) => {
  if (r.pct === undefined && !r.tiers?.length) x.addIssue({ code: "custom", message: "Give each rate a percentage" });
  if (r.from && r.to && r.from > r.to) x.addIssue({ code: "custom", message: "A rate ends before it begins" });
  r.tiers?.forEach((t, i, all) => {
    if ((t.upTo === null) !== (i === all.length - 1)) x.addIssue({ code: "custom", message: "Only the last step has no upper amount" });
    if (i && t.upTo !== null && t.upTo <= (all[i - 1]!.upTo ?? 0)) x.addIssue({ code: "custom", message: "Each step must end above the one before it" });
  });
});
export const TermsShape = z.object({
  rates: z.array(RateShape).min(1, "Add at least one rate").max(300).superRefine((rates, x) => {
    const seen = new Map<string, number>();
    rates.forEach((r, i) => {
      const key = JSON.stringify([plain(r.customer ?? ""), plain(r.product ?? ""), r.from ?? ""]), first = seen.get(key);
      if (first === undefined) return void seen.set(key, i);
      const who = r.customer || r.product ? [r.customer, r.product].filter(Boolean).join(" and ") : "all customers and products";
      x.addIssue({ code: "custom", message: `Rate ${first + 1} (${rateWords(rates[first]!)}) and rate ${i + 1} (${rateWords(r)}) are both for ${who}, and ${r.from ? "begin on the same day" : "neither has a first day"}. Keep one, or give one of them another first day` });
    });
  }),
  /** Kept as they were when a form leaves them out. */
  names: z.array(z.object({ what: z.enum(["customer", "product"]), name: text(200).min(1), as: text(200).min(1).nullable() })).max(2000).optional(),
  split: Pct,
  earned: z.enum(["booked", "shipped", "paid"]),
  pays: z.object({ days: z.number().int().min(0).max(365), from: z.enum(["day", "month-end"]) }).nullable(),
  tail: z.object({ orders: z.enum(["all", "shipped-within", "none", "silent"]), shipDays: z.number().int().min(0).max(3650).optional(), quoteDays: z.number().int().min(0).max(3650).optional() })
    .refine((t) => t.orders !== "shipped-within" || t.shipDays !== undefined, "Say within how many days the goods must ship"),
});
export const PrincipalShape = z.object({
  name: text(160).min(1, "Give the principal a name"), address: text(400).default(""), contact: text(160).default(""), agreement_date: day,
  terms: TermsShape, words: z.partialRecord(z.enum(["rates", "split", "earned", "pays", "tail", "quotes"]), text(2000)).default({}),
});
export const EndShape = z.object({
  ended_on: Day, ended_by: z.enum(["principal", "agency"]), notice_on: day, notice_end: day, handled_money: z.boolean().default(false),
  law_state: z.string().refine((s) => s in laws, "We have not read that state's law").nullable(), law_fits: z.boolean().default(false),
}).refine((e) => !e.notice_on || e.notice_on <= e.ended_on, "The notice came after the last day. Check both dates");
export const OrderShape = z.object({
  no: text(80).min(1, "Give the order number"), customer: text(200).min(1, "Give the customer"), product: text(200).default(""), placed_on: day, amount: Cents,
  split: Pct.nullish().transform((n) => n ?? null), cancelled_on: day, quote_no: text(80).nullish().transform((s) => s || null), note: text(1000).default(""),
  shipments: z.array(z.object({ id: z.string().max(64).optional(), shipped_on: Day, invoice: text(80).default(""), amount: Cents, paid_on: day })).max(500).default([]),
});
export const QuoteShape = z.object({ no: text(80).min(1, "Give the quote number"), customer: text(200).min(1, "Give the customer"), product: text(200).default(""), quoted_on: Day, amount: Cents });
export const LineShape = z.object({ order_no: text(80).default(""), invoice: text(80).default(""), customer: text(200).default(""), invoice_date: day, sales: Cents.nullable(), pct: Pct.nullable(), commission: Cents });
export const CheckShape = z.object({ through: Day, total: Cents.nullable(), lines: z.array(LineShape).min(1, "A statement needs at least one line").max(5000), agree: z.boolean().default(false) });

export const principal = ({ data }: W, id: string) => data.get<PrincipalRow>("principal", id, "That principal");
export const termsOf = (p: PrincipalRow) => JSON.parse(p.terms) as Terms;
export const wordsOf = (p: PrincipalRow) => JSON.parse(p.words) as Words;

export function savePrincipal(ws: W, given: z.infer<typeof PrincipalShape>, id?: string) {
  const twin = ws.data.list<PrincipalRow>("principal", { limit: ALL }).find((p) => p.id !== id && p.name.toLowerCase() === given.name.toLowerCase());
  if (twin) throw new Oops(409, `You already have a principal called ${twin.name}.`, "same_name");
  if (id && !given.terms.names) { const { names } = termsOf(principal(ws, id)); if (names) given = { ...given, terms: { ...given.terms, names } }; }
  return id ? ws.data.update<PrincipalRow>("principal", id, given, "That principal") : ws.data.insert<PrincipalRow>("principal", given);
}

export const NameShape = z.object({ what: z.enum(["customer", "product"]), name: text(200).min(1), /** True: the same. False: another one. Null: ask again. */ same: z.boolean().nullable(), as: text(200).default("") });
/** Keeps what a person said about a name. Every sum is worked out again from it. */
export function settleName(ws: W, id: string, v: z.infer<typeof NameShape>) {
  const p = principal(ws, id), terms = termsOf(p), rest = (terms.names ?? []).filter((n) => !(n.what === v.what && plain(n.name) === plain(v.name)));
  if (v.same && !terms.rates.some((r) => plain(r[v.what] ?? "") === plain(v.as) && plain(v.as))) throw new Oops(400, "That name is not in the agreement any more. Reload the page.");
  ws.data.update("principal", id, { terms: { ...terms, names: v.same === null ? rest : [...rest, { what: v.what, name: v.name, as: v.same ? v.as : null }] } }, "That principal");
  return p;
}

export function saveOrder(ws: W, principalId: string, given: z.infer<typeof OrderShape>, id?: string): OrderRow {
  principal(ws, principalId);
  const { shipments, ...order } = given;
  return db().transaction(() => {
    const twin = ws.data.list<OrderRow>("sales_order", { where: { principal_id: principalId, no: order.no }, limit: 1 })[0];
    if (twin && twin.id !== id) throw new Oops(409, `Order ${order.no} is already here.`, "same_order");
    const row = id ? ws.data.update<OrderRow>("sales_order", id, order, "That order") : ws.data.insert<OrderRow>("sales_order", { ...order, principal_id: principalId });
    const old = new Set(ws.data.list<ShipmentRow>("shipment", { where: { order_id: row.id }, order: "shipped_on", limit: ALL }).map((s) => s.id));
    for (const { id: known, ...s } of shipments) {
      // A shipment keeps its id, because decisions about it are saved under that id.
      if (known && old.delete(known)) ws.data.update("shipment", known, s);
      else ws.data.insert("shipment", { ...s, order_id: row.id });
    }
    for (const gone of old) ws.data.remove("shipment", gone);
    return row;
  })();
}

type Cells = Partial<Record<Field, string>>;
export const ImportShape = z.object({ rows: z.array(z.partialRecord(z.enum(["order", "invoice", "customer", "product", "date", "amount", "placed", "shipDate", "shipAmount", "paidOn", "split", "quote"]), z.string().max(300))).min(1, "There are no rows to add").max(5000) });
export type ImportResult = { added: number; updated: number; skipped: { row: number; why: string }[] };

/** Rows of one order may repeat, one for each invoice. What is already here is filled in, never doubled. */
export function importOrders(ws: W, principalId: string, rows: Cells[], room: (adding: number) => void): ImportResult {
  principal(ws, principalId);
  const out: ImportResult = { added: 0, updated: 0, skipped: [] }, have = new Map(orderRows(ws, principalId).map((o) => [o.no.toLowerCase(), o])), touched = new Set<string>();
  room(new Set(rows.map((r) => r.order?.trim().toLowerCase()).filter((n) => n && !have.has(n))).size);
  db().transaction(() => rows.forEach((r, i) => {
    const skip = (why: string) => { out.skipped.push({ row: i + 1, why }); }, no = r.order?.trim(), full = (v?: string) => (v?.trim() ? dayOf(v) : null);
    if (!no || !r.customer?.trim()) return skip("No order number or customer.");
    const amount = cents(r.amount ?? ""), sent = cents(r.shipAmount ?? ""), shipDate = full(r.shipDate), placed = full(r.placed), paid = full(r.paidOn), split = r.split?.trim() ? pctOf(r.split) : null;
    if (r.placed?.trim() && !placed) return skip(`"${r.placed}" is not a full order date.`);
    if (r.shipDate?.trim() && !shipDate) return skip(`"${r.shipDate}" is not a full ship date.`);
    if (r.paidOn?.trim() && !paid) return skip(`"${r.paidOn}" is not a full date for the payment.`);
    if (r.split?.trim() && split === null) return skip(`"${r.split}" is not a percentage.`);
    if (amount === null && sent === null) return skip("No amount.");
    let o = have.get(no.toLowerCase());
    if (!o) {
      o = ws.data.insert<OrderRow>("sales_order", { principal_id: principalId, no: no.slice(0, 80), customer: r.customer.trim().slice(0, 200), product: (r.product ?? "").trim().slice(0, 200), placed_on: placed, amount: amount ?? 0, split, quote_no: r.quote?.trim().slice(0, 80) || null });
      have.set(no.toLowerCase(), o); touched.add(o.id); out.added++;
    } else if (!touched.has(o.id)) { touched.add(o.id); out.updated++; }
    if (!shipDate) return;
    const invoice = (r.invoice ?? "").trim().slice(0, 80), size = sent ?? amount!, old = ws.data.list<ShipmentRow>("shipment", { where: { order_id: o.id }, order: "shipped_on", limit: ALL });
    const twin = old.find((s) => (invoice ? s.invoice === invoice : s.shipped_on === shipDate && s.amount === size));
    if (twin) { if (paid && !twin.paid_on) ws.data.update("shipment", twin.id, { paid_on: paid }); } else ws.data.insert("shipment", { order_id: o.id, shipped_on: shipDate, invoice, amount: size, paid_on: paid });
    // With no order amount given, the order is as large as what shipped.
    if (amount === null && touched.has(o.id)) { const all = ws.data.list<ShipmentRow>("shipment", { where: { order_id: o.id }, order: "shipped_on", limit: ALL }).reduce((n, s) => n + Math.max(0, s.amount), 0); if (all > o.amount) { ws.data.update("sales_order", o.id, { amount: all }); o.amount = all; } }
  }))();
  return out;
}
export function importQuotes(ws: W, principalId: string, rows: Cells[]): ImportResult {
  principal(ws, principalId);
  const out: ImportResult = { added: 0, updated: 0, skipped: [] }, have = new Set(ws.data.list<QuoteRow>("quote", { where: { principal_id: principalId }, limit: ALL }).map((q) => q.no.toLowerCase()));
  db().transaction(() => rows.forEach((r, i) => {
    const no = r.quote?.trim(), on = dayOf(r.date ?? ""), amount = cents(r.amount ?? ""), skip = (why: string) => { out.skipped.push({ row: i + 1, why }); };
    if (!no || !r.customer?.trim()) return skip("No quote number or customer.");
    if (!on) return skip(`"${r.date ?? ""}" is not a full quote date.`);
    if (amount === null) return skip("No amount.");
    if (have.has(no.toLowerCase())) return skip(`Quote ${no} is already here.`);
    ws.data.insert("quote", { principal_id: principalId, no: no.slice(0, 80), customer: r.customer.trim().slice(0, 200), product: (r.product ?? "").trim().slice(0, 200), quoted_on: on, amount });
    have.add(no.toLowerCase()); out.added++;
  }))();
  return out;
}

export const orderRows = ({ data }: W, principalId: string) => data.list<OrderRow>("sales_order", { where: { principal_id: principalId }, order: "placed_on", desc: true, added: true, limit: ALL });
export const statementLines = ({ data }: W, id: string) => data.list<LineRow>("statement_line", { where: { statement_id: id }, order: "position", limit: ALL });
export const columnsOf = (s: StatementRow) => JSON.parse(s.columns) as Columns;

export function checkStatement(ws: W, id: string, given: z.infer<typeof CheckShape>, by: string) {
  const s = ws.data.get<StatementRow>("statement", id, "That statement"), sum = given.lines.reduce((n, l) => n + l.commission, 0);
  if (given.total !== null && given.total !== sum && !given.agree) throw new Oops(409, "The lines do not add up to the total on the statement. Correct a line or the total, or say that you want to keep it as it is.", "total_differs");
  db().transaction(() => {
    const old = statementLines(ws, id), was = JSON.stringify(plainLines(old));
    for (const l of old) ws.data.remove("statement_line", l.id);
    given.lines.forEach((l, position) => ws.data.insert("statement_line", { ...l, position, statement_id: id }));
    // What somebody checked stays, unless it is the same again.
    if (s.state === "checked" && (s.through !== given.through || s.total !== given.total || was !== JSON.stringify(plainLines(statementLines(ws, id))))) ws.data.insert("checked_statement", { statement_id: id, through: s.through, total: s.total, lines: was, checked_by: s.checked_by, checked_at: s.checked_at ?? "", changed_by: by });
    ws.data.update("statement", id, { state: "checked", through: given.through, total: given.total, checked_by: by, checked_at: new Date().toISOString() });
  })();
  return s;
}

function grouped<T>(all: T[], by: (x: T) => string) { const out = new Map<string, T[]>(); for (const x of all) { const k = by(x), have = out.get(k); if (have) have.push(x); else out.set(k, [x]); } return out; }
export type Fact = ReturnType<typeof book>;

/** Everything about one principal, worked out again from the records each time. No sum is stored. */
export function book(ws: W, principalId: string, on = today(ws)) {
  const p = principal(ws, principalId), terms = termsOf(p), where = { principal_id: principalId };
  const shipments = grouped(db().prepare("select s.* from shipment s join sales_order o on o.id = s.order_id where s.workspace_id = o.workspace_id and o.principal_id = ? order by s.shipped_on, s.rowid").all(principalId) as ShipmentRow[], (s) => s.order_id);
  const rows = orderRows(ws, principalId);
  const orders: Order[] = rows.map((o) => ({ id: o.id, no: o.no, customer: o.customer, product: o.product, placed: o.placed_on, amount: o.amount, split: o.split, cancelled: o.cancelled_on, quote: o.quote_no, shipments: (shipments.get(o.id) ?? []).map((s) => ({ id: s.id, date: s.shipped_on, invoice: s.invoice, amount: s.amount, paidOn: s.paid_on })) }));
  const quotes: Quote[] = ws.data.list<QuoteRow>("quote", { where, order: "quoted_on", desc: true, limit: ALL }).map((q) => ({ id: q.id, no: q.no, customer: q.customer, product: q.product, date: q.quoted_on, amount: q.amount }));
  const statements = ws.data.list<StatementRow>("statement", { where, order: "through", desc: true, added: true, limit: ALL }), done = statements.filter((s) => s.state === "checked"), through = done[0]?.through ?? "";
  const at = new Map(done.map((s) => [s.id, s]));
  const lines: Line[] = (db().prepare("select l.* from statement_line l join statement s on s.id = l.statement_id where s.principal_id = ? and s.state = 'checked' order by s.through, s.rowid, l.position").all(principalId) as LineRow[])
    .map((l) => ({ id: l.id, date: l.invoice_date ?? at.get(l.statement_id)!.through!, order: l.order_no, invoice: l.invoice, customer: l.customer, sales: l.sales, pct: l.pct, commission: l.commission }));
  const from = new Map((db().prepare("select l.id, l.statement_id from statement_line l join statement s on s.id = l.statement_id where s.principal_id = ?").all(principalId) as { id: string; statement_id: string }[]).map((l) => [l.id, l.statement_id]));
  const checked = check(orders.flatMap((o) => earnings(terms, o)), lines, through);
  const decisions = ws.data.list<DecisionRow>("decision", { where, limit: ALL }), said = new Map(decisions.filter((d) => d.kind === "short").map((d) => [d.key, d]));
  const loose = checked.loose.map((l) => ({ ...l, near_name: l.why === "no order" ? nearFor(terms, l.line.customer, "", l.line.date) : null, said: said.get(l.line.id), alone: l.why === "no order" ? alone(terms, l.line) : null }));
  /** Short and still open: nobody has settled it or let it go. */
  const open = checked.results.filter((r) => (r.state === "short" || r.state === "missing") && !["settled", "dropped"].includes(said.get(r.earning.id)?.choice ?? ""));
  /** Commission taken back on lines that fit no order, until somebody settles it. */
  const back = loose.filter((l) => l.why === "taken back" && !["settled", "dropped"].includes(l.said?.choice ?? "")), backSum = -back.reduce((n, l) => n + l.line.commission, 0);
  const names = new Map<string, Near & { orders: number }>();
  for (const n of [...new Map(checked.results.filter((r) => r.earning.near).map((r) => [r.earning.orderId, r.earning.near!])).values(), ...loose.flatMap((l) => l.near_name ?? [])]) { const k = `${n.what} ${plain(n.name)}`, have = names.get(k); if (have) have.orders++; else names.set(k, { ...n, orders: 1 }); }
  const noRate = new Set(checked.results.filter((r) => r.state === "no-rate").map((r) => r.earning.orderId)).size;
  const payments = ws.data.list<PaymentRow>("payment", { where, order: "received_on", limit: ALL }), received = payments.reduce((n, x) => n + x.amount, 0);
  const choices: Choices = Object.fromEntries(decisions.filter((d) => d.kind === "claim").map((d) => [d.key, d.choice as "in" | "out"]));
  const ended = p.ended_on ? claim({ terms, orders, quotes, results: checked.results, today: on, choices, payments: payments.map((x) => ({ on: x.received_on, amount: x.amount })), state: p.law_fits ? p.law_state : null, ending: { end: p.ended_on, by: p.ended_by!, noticeDays: p.notice_on ? daysBetween(p.notice_on, p.ended_on) : null, noticeEnd: p.notice_end, handledMoney: !!p.handled_money } }) : null;
  const paid = lines.reduce((n, l) => n + l.commission, 0);
  return { p, terms, words: wordsOf(p), orders, quotes, statements, through, lines, from, checked: { ...checked, loose }, back, backSum, /** Names that look like one in the agreement. */ names: [...names.values()], /** Orders that can't be judged yet. */ noRate, open, openShort: open.reduce((n, r) => n + r.short, 0), looseShort: loose.reduce((n, l) => n + Math.max(0, l.alone?.short ?? 0), 0), said, decisions, payments, received, claim: ended, left: ended ? Math.max(0, ended.owed - received) : 0, paid };
}

export const DecideShape = z.object({ kind: z.enum(["short", "claim"]), key: z.string().min(3).max(140), choice: z.enum(["asked", "settled", "dropped", "in", "out"]).nullable(), note: text(1000).default("") })
  .refine((d) => d.choice === null || (d.kind === "claim") === (d.choice === "in" || d.choice === "out"), "That is not a choice here");
export function decide(ws: W, principalId: string, d: z.infer<typeof DecideShape>, by: string) {
  const b = book(ws, principalId), r = b.checked.results.find((x) => x.earning.id === d.key);
  const l = r || d.kind === "claim" ? undefined : b.checked.loose.find((x) => x.line.id === d.key && x.why === "taken back");
  if (!r && !l) throw new Oops(404, "That order is not here any more. Reload the page.");
  const subject = r ? `Order ${r.earning.orderNo}${r.earning.invoice ? `, invoice ${r.earning.invoice}` : ""}` : `Commission taken back, ${l!.line.order || l!.line.invoice || l!.line.customer || "no number"}`;
  const old = b.decisions.find((x) => x.kind === d.kind && x.key === d.key);
  const was = old && { choice: old.choice, note: old.note, by: old.by_name, at: old.updated_at };
  if (d.choice === null) { if (old) ws.data.remove("decision", old.id); return { subject, was }; }
  if (d.kind === "claim" && d.choice === "in" && !r!.earning.rate) throw new Oops(400, r!.earning.near ? r!.why.join(" ") : r!.earning.clash.length ? "The agreement has more than one rate for this sale. Settle which one counts first, then it can be counted." : "The agreement has no rate for this sale. Add the rate first, then it can be counted.");
  const row = { choice: d.choice, note: d.note, by_name: by };
  if (old) ws.data.update("decision", old.id, row); else ws.data.insert("decision", { id: randomUUID(), principal_id: principalId, kind: d.kind, key: d.key, ...row });
  return { subject, was };
}
