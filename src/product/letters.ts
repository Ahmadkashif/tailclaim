import { type Claim, type Item } from "../engine/claim.ts";
import { addDays } from "../engine/dates.ts";
import { type Law, laws } from "../engine/law.ts";
import { dollars } from "../engine/money.ts";
import type { Fact } from "./records.ts";

export const long = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" });
export const DRAFT = "Draft for review by an attorney";

/** One row of the schedule, copied as it was on the day of the letter. */
export type ScheduleRow = { group: "owed" | "due" | "later"; order: string; invoice: string; customer: string; placed: string | null; shipped: string | null; sales: number; rate: string; split: number; commission: number; paid: number; unpaid: number; due: string | null; lawBy: string | null; why: string; by: string };
export type Schedule = { agency: string; principal: string; ended: string; rows: ScheduleRow[]; owed: number; /** Not there on letters made before we kept it apart. */ notDue?: number; later: number; received: number; left: number; law: string | null; most: number };

const PARTS = ["owed", "due", "later"];
export const PART = { owed: "Owed now", due: "Earned, not due yet", later: "Covered, not yet earned" };
const pct = (n: number) => `${Math.round(n * 10_000) / 10_000}%`;
export const rateText = (i: Item) => { const r = i.result.earning.rate; return !r ? "no rate" : r.tiers?.length ? "by steps" : pct(r.pct ?? 0); };
export function scheduleOf(b: Fact, agency: string): Schedule {
  const c = b.claim!, who = new Map(b.decisions.filter((d) => d.kind === "claim").map((d) => [d.key, d.by_name]));
  const rows = c.items.filter((i) => i.group === "owed" || i.group === "due" || i.group === "later").map((i): ScheduleRow => {
    const e = i.result.earning;
    return { group: i.group as "owed" | "due" | "later", order: e.orderNo, invoice: e.invoice, customer: e.customer, placed: e.placed, shipped: e.shipped, sales: e.sales, rate: rateText(i), split: e.split, commission: e.commission, paid: i.result.paid, unpaid: i.unpaid, due: i.due, lawBy: i.lawBy, why: i.why, by: i.chosen ? (who.get(e.id) ?? "") : "" };
  }).sort((x, y) => (x.group === y.group ? (x.placed ?? "").localeCompare(y.placed ?? "") || x.order.localeCompare(y.order) : PARTS.indexOf(x.group) - PARTS.indexOf(y.group)));
  return { agency, principal: b.p.name, ended: b.p.ended_on!, rows, owed: c.owed, notDue: c.notDue, later: c.later, received: b.received, left: b.left, law: c.law, most: c.most };
}

/** What the law may add, said as "up to" and never added to the commission. */
export function lateWords(law: Law, c: Claim): string | null {
  const late = c.items.filter((i) => i.late);
  if (!late.length) return null;
  return late.every((i) => i.late!.replaces) ? `up to ${dollars(c.most)} in place of the ${dollars(c.overdue)} that is still overdue` : `up to ${dollars(c.most)} on top of the commission`;
}

export function letterBody(b: Fact, x: { agency: string; signer: string; dated: string }): string {
  const { p, words } = b, c = b.claim!, law = c.law ? laws[c.law]! : null, owed = c.items.filter((i) => i.group === "owed"), soon = c.items.filter((i) => i.group === "due"), later = c.items.filter((i) => i.group === "later");
  const pay = addDays(x.dated, 14), quoted = [["The agreement says when commission is earned", words.earned], ["It says when commission is paid", words.pays], ["It says about orders after the end", words.tail], ["It says about quotes", words.quotes]].filter(([, w]) => w?.trim()).map(([a, w]) => `${a}: "${w!.trim()}"`);
  const by = owed.filter((i) => i.left > 0).map((i) => i.lawBy).filter((d): d is string => !!d).sort(), late = law && lateWords(law, c);
  return [
    long(x.dated), "", p.contact, p.name, ...p.address.split("\n"), "",
    `Re: Commission owed to ${x.agency}${p.agreement_date ? ` under our agreement of ${long(p.agreement_date)}` : ""}`, "",
    `${p.contact ? `Dear ${p.contact}` : "Hello"},`, "",
    `Our representation of ${p.name} ended on ${long(p.ended_on!)}. By our records, ${dollars(b.left)} of commission is earned and unpaid. The attached schedule lists ${owed.length === 1 ? "the order" : `each of the ${owed.length} entries`} with its sales, its rate and what has been paid.${b.received ? ` It comes to ${dollars(c.owed)}, less ${dollars(b.received)} you have paid since.` : ""}`, "",
    ...quoted.flatMap((q) => [q, ""]),
    ...(soon.length ? [`The schedule also lists ${soon.length} ${soon.length === 1 ? "entry" : "entries"}, worth ${dollars(c.notDue)}, that ${soon.length === 1 ? "is" : "are"} earned but not due yet. ${soon.length === 1 ? `It is due on ${long(soon[0]!.due!)}.` : `The first is due on ${long(soon.map((i) => i.due!).sort()[0]!)}.`} We don't ask for ${soon.length === 1 ? "it" : "them"} today.`, ""] : []),
    ...(b.back.length ? [`Your statements also took back ${dollars(b.backSum)} that we can't match to an order: ${b.back.slice(0, 12).map(backName).join(", ")}${b.back.length > 12 ? " and others" : ""}. It is not in the sum above. Please tell us what it was for.`, ""] : []),
    ...(later.length ? [`The schedule also lists ${later.length} ${later.length === 1 ? "entry" : "entries"}, worth ${dollars(c.later)} in commission, that ${later.length === 1 ? "is" : "are"} covered by the agreement but not yet earned. Please tell us as each one ships and is paid for.`, ""] : []),
    ...(c.quotes.length ? [`${c.quotes.length === 1 ? "One quote" : `${c.quotes.length} quotes`} we gave before the end ${c.quotes.length === 1 ? "is" : "are"} still open: ${c.quotes.slice(0, 12).map((q) => `${q.quote.no} (${q.quote.customer})`).join(", ")}${c.quotes.length > 12 ? " and others" : ""}. Please tell us if any becomes an order.`, ""] : []),
    ...(law ? [`We believe ${law.name}'s sales representative law (${law.law}) applies. ${by.length ? `By our reading, the first of these payments ${by[0]! < x.dated ? "was" : "is"} due by ${long(by[0]!)}.` : law.says[0]!}${late ? ` For commission that stays unpaid, the law allows ${late}. That is not part of the sum above.` : ""}`, ""] : []),
    `Please pay ${dollars(b.left)} by ${long(pay)}, or tell us in writing which entries you see differently and why. If your records show payments we have missed, please send them and we will correct the schedule.`, "",
    "Thank you,", "", "", x.signer, x.agency,
  ].filter((l, i, all) => !(l === "" && all[i - 1] === "" && all[i + 1] === "") || i > all.length - 6).join("\n").replace(/^(.*\n)\n\n/, "$1\n");
}

const backName = ({ line: l }: Fact["back"][number]) => `${dollars(-l.commission)} on ${l.order ? `order ${l.order}` : l.invoice ? `invoice ${l.invoice}` : l.customer || "a line without a number"}`;
/** A message about this month's shortfalls, to paste into an email. */
export function askText(b: Fact, agency: string): string {
  const rows = b.open.map((r, i) => { const e = r.earning; return `${i + 1}. Order ${e.orderNo}${e.invoice ? `, invoice ${e.invoice}` : ""}, ${e.customer}: sales ${dollars(e.sales)}, commission ${dollars(e.commission)}, paid ${dollars(r.paid)}, short ${dollars(r.short)}. ${r.why.join(" ")}`; });
  const back = b.back.length ? [`${rows.length ? "The statements also" : "They"} took back ${dollars(b.backSum)} that we can't match to an order: ${b.back.map(backName).join(", ")}. Please tell us what it was for.`, ""] : [];
  if (!rows.length) return [`Hello${b.p.contact ? ` ${b.p.contact}` : ""},`, "", `We checked your commission statements through ${long(b.through)} against our orders.`, "", ...back, "Thank you,", agency].join("\n");
  return [`Hello${b.p.contact ? ` ${b.p.contact}` : ""},`, "", `We checked your commission statements through ${long(b.through)} against our orders. ${rows.length === 1 ? "One entry looks" : `${rows.length} entries look`} short, ${dollars(b.openShort)} in all:`, "", ...rows, "", ...back, "Could you check these and add what is missing to the next statement? If we have something wrong, please tell us which entry and why.", "", "Thank you,", agency].join("\n");
}

/** Spreadsheets run a cell that begins with one of these as a formula, so such a cell gets a mark in front. */
const cell = (v: string | number | null) => { let s = String(v ?? ""); if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const plainMoney = (c: number) => (c / 100).toFixed(2);
export function scheduleCsv(s: Schedule): string {
  const head = ["Part", "Order", "Invoice", "Customer", "Ordered", "Shipped", "Sales", "Rate", "Your part %", "Commission", "Paid", "Unpaid", "Due under the agreement", "Due under the law", "Why", "Decided by"];
  const rows = s.rows.map((r) => [r.group === "later" ? "Not yet earned" : PART[r.group], r.order, r.invoice, r.customer, r.placed, r.shipped, +plainMoney(r.sales), r.rate, r.split, +plainMoney(r.commission), +plainMoney(r.paid), +plainMoney(r.unpaid), r.due, r.lawBy, r.why, r.by]);
  const sum = (name: string, c: number) => [name, ...Array<string>(10).fill(""), +plainMoney(c)];
  return `\uFEFF${[[DRAFT], head, ...rows, sum("Owed now", s.owed), sum("Received since the end", -s.received), sum("Left to pay", s.left), ...(s.notDue ? [sum(PART.due, s.notDue)] : []), sum("Not yet earned", s.later)].map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;
}
