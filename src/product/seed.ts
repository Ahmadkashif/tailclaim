import { randomUUID } from "node:crypto";
import { earnings } from "../engine/commission.ts";
import { addDays, monthEnd } from "../engine/dates.ts";
import { tableGrid } from "../engine/read/pages.ts";
import type { Terms } from "../engine/types.ts";
import type { Scoped } from "../server/scoped.ts";
import { today } from "../server/zone.ts";
import { letterBody, scheduleOf } from "./letters.ts";
import { gridFrom } from "./reading.ts";
import { book, checkStatement, decide, LineShape, OrderShape, PrincipalShape, saveOrder, savePrincipal, type StatementRow, type Words } from "./records.ts";

const AGENCY = "Fairlane Rep Group (sample)", WHO = "Sam Sample";
type Given = { no: string; customer: string; product: string; placed: string; amount: number; quote?: string; split?: number; ships: [after: number, part: number, paidAfter: number | null][] };

/** Fills a sample workspace. Every company, person and amount here is made up. */
export function seedSample({ id, data }: { id: string; data: Scoped }) {
  const ws = { id, data }, now = today(ws);
  /** The last day of the month so many months ago. */
  const month = (back: number) => { const [y, m] = now.split("-").map(Number) as [number, number]; return monthEnd(new Date(Date.UTC(y, m - 1 - back, 1)).toISOString().slice(0, 10)); };
  const day = (back: number, d: number) => `${month(back).slice(0, 8)}${String(d).padStart(2, "0")}`;
  const add = (name: string, terms: Terms, words: Words, x: { contact: string; address: string; agreed: string }) => savePrincipal(ws, PrincipalShape.parse({ name, terms, words, contact: x.contact, address: x.address, agreement_date: x.agreed })).id;
  const orders = (id: string, list: Given[]) => list.forEach((o, i) => saveOrder(ws, id, OrderShape.parse({
    no: o.no, customer: o.customer, product: o.product, placed_on: o.placed, amount: o.amount, quote_no: o.quote, split: o.split,
    // Nothing in the sample has happened in the future.
    shipments: o.ships.map(([after, part, paid], n) => ({ shipped_on: addDays(o.placed, after), invoice: `${o.no.replace(/\D/g, "")}${n + 1}${i}`, amount: Math.round((o.amount * part) / 100), paid_on: paid === null || addDays(o.placed, after + paid) > now ? null : addDays(o.placed, after + paid) })).filter((s) => s.shipped_on <= now),
  })));
  type L = { order_no: string; invoice: string; customer: string; invoice_date: string | null; sales: number; pct: number; commission: number };
  /** A statement with what the terms say was due in that month, changed by `wrong` the way real ones go wrong. */
  const statement = (id: string, name: string, through: string, wrong: (l: L[]) => L[] = (l) => l) => {
    const b = book(ws, id), from = `${through.slice(0, 8)}01`;
    const lines = wrong(b.orders.flatMap((o) => earnings(b.terms, o)).filter((e) => e.due && e.due >= from && e.due <= through).map((e) => ({ order_no: e.orderNo, invoice: e.invoice, customer: e.customer, invoice_date: e.shipped, sales: e.sales, pct: e.rate?.pct ?? 0, commission: e.commission })));
    if (!lines.length) return;
    const s = data.insert<StatementRow>("statement", { principal_id: id, state: "draft", how: "typed", file_name: name });
    checkStatement(ws, s.id, { through, total: lines.reduce((n, l) => n + l.commission, 0), lines: lines.map((l) => LineShape.parse(l)), agree: false }, WHO);
  };

  // A line that is still yours: three statements with the usual faults, and one that waits to be checked.
  const hartwell = add("Hartwell Valve Company (sample)", { rates: [{ pct: 5 }, { product: "Actuators", pct: 7 }, { customer: "Birch Industrial", pct: 4 }], split: 100, earned: "shipped", pays: { days: 30, from: "month-end" }, tail: { orders: "all", quoteDays: 90 } },
    { rates: "Five percent of the net invoice price, seven percent on actuators, four percent on sales to Birch Industrial.", earned: "Commission is earned when the Company ships the order.", pays: "The Company pays commission within thirty days after the end of the month of shipment.", tail: "The Representative is paid on all orders accepted before the date of termination, whenever they ship." },
    { contact: "Dana Sample", address: "100 Example Way\nBaltimore, MD 21201", agreed: "2021-03-01" });
  orders(hartwell, [
    { no: "HV-4401", customer: "Birch Industrial", product: "Valves", placed: day(6, 4), amount: 1_842_000, ships: [[20, 100, 30]] },
    { no: "HV-4408", customer: "Delmar Controls", product: "Actuators", placed: day(6, 9), amount: 964_550, ships: [[18, 100, 32]] },
    { no: "HV-4415", customer: "Keystone Supply", product: "Valves", placed: day(6, 17), amount: 2_270_000, ships: [[25, 60, 28], [52, 40, null]] },
    { no: "HV-4423", customer: "Harbor Fluid Power", product: "Valves", placed: day(5, 3), amount: 715_825, ships: [[16, 100, 29]] },
    { no: "HV-4430", customer: "Delmar Controls", product: "Actuators", placed: day(5, 11), amount: 1_310_400, ships: [[14, 100, 31]] },
    { no: "HV-4437", customer: "Keystone Supply", product: "Actuators", placed: day(4, 6), amount: 488_000, ships: [[19, 100, 30]] },
    { no: "HV-4442", customer: "Birch Industrial", product: "Valves", placed: day(4, 12), amount: 2_655_075, ships: [[15, 100, null]] },
    { no: "HV-4450", customer: "Harbor Fluid Power", product: "Valves", placed: day(3, 8), amount: 1_126_000, ships: [[17, 100, null]] },
    { no: "HV-4452", customer: "Keystone Supply", product: "Valves", placed: day(3, 20), amount: 634_000, ships: [[18, 100, null]] },
    { no: "HV-4454", customer: "Delmar Controls", product: "Actuators", placed: day(3, 26), amount: 1_188_000, ships: [[16, 100, null]] },
    { no: "HV-4456", customer: "Delmar Controls", product: "Valves", placed: day(2, 5), amount: 842_300, ships: [[21, 100, null]] },
    { no: "HV-4463", customer: "Keystone Supply", product: "Actuators", placed: day(1, 9), amount: 1_975_000, ships: [[14, 50, null]] },
    { no: "HV-4470", customer: "Birch Industrial", product: "Valves", placed: day(1, 20), amount: 1_260_000, ships: [] },
  ]);
  statement(hartwell, "Hartwell statement 1", month(5));
  statement(hartwell, "Hartwell statement 2", month(4), (l) => l.map((x) => (x.order_no === "HV-4430" ? { ...x, pct: 5, commission: Math.round(x.sales * 0.05) } : x)));
  statement(hartwell, "Hartwell statement 3", month(3), (l) => l.filter((x) => x.order_no !== "HV-4442"));
  statement(hartwell, "Hartwell statement 4", month(2));
  const b = book(ws, hartwell), due = b.orders.flatMap((o) => earnings(b.terms, o)).filter((e) => e.due && e.due > month(2) && e.due <= month(1))
    // One line at the old rate, for the visitor to find.
    .map((e) => (e.orderNo === "HV-4454" ? { ...e, rate: { pct: 5 }, commission: Math.round(e.sales * 0.05) } : e));
  if (due.length) data.insert("statement", { principal_id: hartwell, state: "draft", how: "table", file_name: "Hartwell statement 5.csv", ...gridFrom({ unsure: [], grid: tableGrid([["Hartwell Valve Company (sample)"], [`Commission statement, period ending ${month(1)}`], ["Customer", "PO Number", "Invoice", "Invoice Date", "Net Sales", "Rate", "Commission"], ...due.map((e) => [e.customer, e.orderNo, e.invoice, e.shipped!, (e.sales / 100).toFixed(2), `${e.rate?.pct}%`, (e.commission / 100).toFixed(2)]), ["Total", "", "", "", (due.reduce((n, e) => n + e.sales, 0) / 100).toFixed(2), "", (due.reduce((n, e) => n + e.commission, 0) / 100).toFixed(2)]]) }) });
  decide(ws, hartwell, { kind: "short", key: b.checked.results.find((r) => r.earning.orderNo === "HV-4430")!.earning.id, choice: "asked", note: "Emailed Dana. Waiting for an answer." }, WHO);

  // A line that ended four months ago, with a claim, a letter and a first payment.
  const orrin = add("Orrin Pump Works (sample)", { rates: [{ pct: 6 }, { product: "Service kits", pct: 10 }], split: 100, earned: "shipped", pays: { days: 15, from: "month-end" }, tail: { orders: "all", quoteDays: 60 } },
    { rates: "Six percent of net sales, ten percent on service kits.", earned: "Commission is earned upon shipment.", pays: "Paid by the fifteenth day of the month after shipment.", tail: "Upon termination the Representative shall be paid commission on all orders received before the effective date.", quotes: "Quotations outstanding at termination that become orders within sixty days are commissionable." },
    { contact: "Lee Sample", address: "22 Example Mill Road\nBaltimore, MD 21230", agreed: "2019-06-15" });
  const end = month(4);
  data.insert("quote", { principal_id: orrin, no: "Q-771", customer: "Granite Mechanical", product: "Pumps", quoted_on: day(5, 14), amount: 3_480_000 });
  data.insert("quote", { principal_id: orrin, no: "Q-776", customer: "Linden Equipment", product: "Pumps", quoted_on: day(4, 8), amount: 1_990_000 });
  orders(orrin, [
    { no: "2210", customer: "Fulton Tool", product: "Pumps", placed: day(7, 6), amount: 1_420_000, ships: [[22, 100, 30]] },
    { no: "2218", customer: "Granite Mechanical", product: "Service kits", placed: day(6, 12), amount: 386_000, ships: [[17, 100, 30]] },
    { no: "2231", customer: "Linden Equipment", product: "Pumps", placed: day(5, 10), amount: 2_944_000, ships: [[30, 50, 30], [68, 50, null]] },
    { no: "2239", customer: "Fulton Tool", product: "Pumps", placed: day(4, 4), amount: 1_875_500, ships: [[40, 100, null]] },
    { no: "2244", customer: "Prairie Supply", product: "Service kits", placed: day(4, 15), amount: 642_000, ships: [[45, 100, null]] },
    { no: "2247", customer: "Prairie Supply", product: "Pumps", placed: day(4, 21), amount: 5_210_000, ships: [] },
    { no: "2255", customer: "Granite Mechanical", product: "Pumps", placed: addDays(end, 25), amount: 3_480_000, quote: "Q-771", ships: [[28, 100, null]] },
    { no: "2260", customer: "Fulton Tool", product: "Pumps", placed: addDays(end, 33), amount: 905_000, ships: [[12, 100, null]] },
  ]);
  statement(orrin, "Orrin statement 1", month(6)); statement(orrin, "Orrin statement 2", month(5)); statement(orrin, "Orrin statement 3", month(4)); statement(orrin, "Orrin statement 4", month(3), (l) => l.slice(0, 1));
  data.update("principal", orrin, { ended_on: end, ended_by: "principal", notice_on: addDays(end, -30), notice_end: end, law_state: "MD", law_fits: 1, law_by: WHO });
  const dated = addDays(now, -20), o = book(ws, orrin, dated);
  data.insert("letter", { principal_id: orrin, dated, body: letterBody(o, { agency: AGENCY, signer: WHO, dated }), schedule: scheduleOf(o, AGENCY), owed: o.left, sent_on: addDays(now, -19), tracking: "Made-up number 0000" });
  data.insert("payment", { id: randomUUID(), principal_id: orrin, received_on: addDays(now, -5), amount: 150_000, note: "First payment after the letter (made up)" });

  // A line shared with another agency, where everything is right.
  const gauge = add("Lindqvist Gauge (sample)", { rates: [{ pct: 8 }], split: 50, earned: "paid", pays: { days: 20, from: "month-end" }, tail: { orders: "silent" } },
    { rates: "Eight percent of the net price.", split: "Commission is shared equally with the agency that serves the customer's head office.", earned: "Commission is earned when the customer pays the invoice." }, { contact: "", address: "", agreed: "2023-01-10" });
  orders(gauge, [
    { no: "LG-118", customer: "Carver Controls", product: "Gauges", placed: day(6, 5), amount: 540_000, ships: [[12, 100, 25]] },
    { no: "LG-121", customer: "Midland Supply", product: "Gauges", placed: day(5, 7), amount: 731_000, ships: [[13, 100, 27]] },
    { no: "LG-126", customer: "Carver Controls", product: "Gauges", placed: day(1, 6), amount: 298_500, ships: [[15, 100, null]] },
  ]);
  for (const m of [4, 3, 2]) statement(gauge, `Lindqvist statement, ${month(m).slice(0, 7)}`, month(m));
}
