import { expect, it } from "vitest";
import { pdfWords } from "@/engine/read/pdf";
import sharp from "sharp";
import { addDays, monthEnd } from "@/engine/dates";
import { strToU8, zipSync } from "fflate";
import { drawPages, readTable } from "@/engine/read/pages";
import { dayOf, guess, pctOf, take } from "@/engine/read/table";
import { askText } from "@/product/letters";
import { book } from "@/product/records";
import { db } from "@/server/db";
import { scoped } from "@/server/scoped";
import { today } from "@/server/zone";
import { Browser, signUp, upload } from "./helpers";
import { ending, order, principal, quote } from "./made";
import { layouts, pdf, rng, truth } from "../made/statements";

const make = async (more: object = {}) => { const p = await signUp(), id = (await p.ok("POST", "/api/principals", principal("Orrin Pump", more))).principal.id as string; return { p, id, at: `/api/principals/${id}` }; };
const line = (order_no: string, commission: number, more: object = {}) => ({ order_no, invoice: `I-${order_no}`, customer: "Birch Supply", invoice_date: "2026-02-05", sales: 100_000, pct: 5, commission, ...more });
const statement = async (p: Awaited<ReturnType<typeof signUp>>, at: string, through: string, lines: object[]) => { const { statement: s } = await p.ok("POST", `${at}/statements`, { typed: true }); await p.ok("PUT", `/api/statements/${s.id}`, { through, total: null, lines }); return s.id as string; };

it("goes from orders and a statement to a shortfall, and keeps what a person said", async () => {
  const { p, at } = await make();
  for (const no of ["1", "2", "3"]) await p.ok("POST", `${at}/orders`, order(no));
  await statement(p, at, "2026-03-31", [line("1", 5000), line("2", 2500)]);
  let b = await p.ok("GET", at);
  expect(b.results.map((r: any) => [r.order, r.state, r.short])).toEqual(expect.arrayContaining([["1", "right", 0], ["2", "short", 2500], ["3", "missing", 5000]]));
  expect(b.short).toBe(7500);
  const key = b.results.find((r: any) => r.order === "2").id;
  await p.ok("PUT", `${at}/decisions`, { kind: "short", key, choice: "settled", note: "Paid by check" });
  b = await p.ok("GET", at); expect(b.short).toBe(5000);
  await p.ok("PUT", `${at}/decisions`, { kind: "short", key, choice: null });
  expect((await p.ok("GET", at)).short).toBe(7500);
  expect((await p.call("PUT", `${at}/decisions`, { kind: "short", key, choice: "in" })).status).toBe(400);
});

it("asks before it keeps lines that do not add up", async () => {
  const { p, at } = await make(), { statement: s } = await p.ok("POST", `${at}/statements`, { typed: true }), body = { through: "2026-03-31", total: 9999, lines: [line("1", 5000)] };
  const res = await p.call("PUT", `/api/statements/${s.id}`, body);
  expect([res.status, (await res.json()).code]).toEqual([409, "total_differs"]);
  await p.ok("PUT", `/api/statements/${s.id}`, { ...body, agree: true });
  expect((await p.ok("GET", `/api/statements/${s.id}`)).lines).toHaveLength(1);
});

it("reads a PDF statement and refuses the same file twice", async () => {
  const { p, at } = await make(), t = truth(rng(3)), bytes = await pdf(t, layouts.plain!), form = () => { const f = new FormData(); f.set("file", new File([bytes as BlobPart], "may.pdf", { type: "application/pdf" })); return f; };
  const { statement: s } = await p.ok("POST", `${at}/statements`, form());
  expect(s.how).toBe("text");
  const res = await p.call("POST", `${at}/statements`, form());
  expect([res.status, (await res.json()).code]).toEqual([409, "same_file"]);
  await p.ok("DELETE", `/api/statements/${s.id}`);
  expect((await p.ok("GET", "/api/files")).files).toHaveLength(0);
}, 60_000);

it("reads the same statement from every type of file it accepts, and refuses the rest", async () => {
  const { p, at } = await make(), day = (n: number) => (Date.UTC(2026, 0, n) - Date.UTC(1899, 11, 30)) / 86_400_000;
  const rows = [["Customer", "Order", "Invoice", "Date", "Net Sales", "Rate", "Commission"], ["Birch Supply", "PO-71", "88231", "01/05/2026", "4,250.00", "5%", "212.50"], ["Delmar Controls", "PO-72", "88240", "01/19/2026", "1,300.40", "5%", "65.02"]];
  const xml = (inner: string) => strToU8(`<?xml version="1.0" encoding="UTF-8"?>${inner}`), main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  // Real sheets keep days and rates as numbers with a style.
  const cell = (r: number, c: number, v: string) => { const at = `${"ABCDEFG"[c]}${r + 1}`; if (!r || c < 3) return `<c r="${at}" t="inlineStr"><is><t>${v}</t></is></c>`; return c === 3 ? `<c r="${at}" s="1"><v>${day(r === 1 ? 5 : 19)}</v></c>` : c === 5 ? `<c r="${at}" s="2"><v>0.05</v></c>` : `<c r="${at}"><v>${v.replace(",", "")}</v></c>`; };
  const xlsx = zipSync({
    "[Content_Types].xml": xml(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/></Types>`),
    "xl/workbook.xml": xml(`<workbook xmlns="${main}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="May" sheetId="1" r:id="rId1"/></sheets></workbook>`),
    "xl/_rels/workbook.xml.rels": xml(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`),
    "xl/styles.xml": xml(`<styleSheet xmlns="${main}"><cellXfs count="3"><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="9"/></cellXfs></styleSheet>`),
    "xl/worksheets/sheet1.xml": xml(`<worksheet xmlns="${main}"><sheetData>${rows.map((r, i) => `<row r="${i + 1}">${r.map((v, c) => cell(i, c, v)).join("")}</row>`).join("")}</sheetData></worksheet>`),
  });
  const t = truth(rng(3)), paper = await pdf(t, layouts.plain!), [png] = await drawPages(paper, 1), picture = sharp(png!), csv = rows.map((r) => r.map((v) => `"${v}"`).join(",")).join("\n"), tabs = rows.map((r) => r.join("\t")).join("\n");
  const small = 212_50 + 65_02, big = t.reduce((n, l) => n + l.commission, 0);
  const parts = csv.replaceAll('"5%"', '"0.05"');
  const files: [string, Uint8Array | string, string, number][] = [["a.csv", csv, "text/csv", small], ["b.csv", parts, "text/csv", small], ["a.txt", tabs, "text/plain", small], ["a.xlsx", xlsx, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", small], ["a.pdf", paper, "application/pdf", big], ["a.png", png!, "image/png", big], ["a.jpg", await picture.clone().jpeg({ quality: 88 }).toBuffer(), "image/jpeg", big], ["a.webp", await picture.clone().webp({ quality: 88 }).toBuffer(), "image/webp", big]];
  for (const [name, data, type, sum] of files) {
    expect((await p.ok("POST", `${at}/statements`, upload(name, data as BlobPart, type))).statement.how, name).toBe(sum === small ? "table" : type === "application/pdf" ? "text" : "picture");
    const { grid } = await readTable(typeof data === "string" ? strToU8(data) : data, type), r = take(grid, "statement", guess(grid, "statement"));
    expect([name, r.sum], name).toEqual([name, sum]);
    if (sum === small) expect(r.rows.map((x) => [x.cells.order, dayOf(x.cells.date ?? ""), pctOf(x.cells.pct ?? ""), x.wrong]), name).toEqual([["PO-71", "2026-01-05", 5, []], ["PO-72", "2026-01-19", 5, []]]);
  }
  for (const [name, data] of [["old.xls", new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])], ["run.exe", new Uint8Array([0x4d, 0x5a, 0x90, 0, 3, 0, 0, 0])]] as const) { const res = await p.call("POST", `${at}/statements`, upload(name, data)); expect([name, res.status >= 400 && res.status < 500], (await res.json()).error).toEqual([name, true]); }
}, 180_000);

it("reads orders from a paste, adds them once, and says which rows it left out", async () => {
  const { p, at } = await make(), text = ["Order No\tCustomer\tOrder Date\tAmount\tInvoice\tShip Date\tInvoiced Amount", "A-1\tBirch\t1/5/2026\t1,000.00\tI1\t1/20/2026\t400.00", "A-1\tBirch\t1/5/2026\t1,000.00\tI2\t2/20/2026\t600.00", "A-2\tDelmar\tsoon\t50.00\t\t\t"].join("\n");
  const { grid, guess } = await p.ok("POST", "/api/read", { kind: "orders", text });
  expect(guess.columns).toMatchObject({ order: 0, customer: 1, placed: 2, amount: 3, invoice: 4, shipDate: 5, shipAmount: 6 });
  const rows = grid.rows.slice(1).map((r: string[]) => ({ order: r[0], customer: r[1], placed: r[2], amount: r[3], invoice: r[4], shipDate: r[5], shipAmount: r[6] }));
  expect(await p.ok("POST", `${at}/import`, { kind: "orders", rows })).toEqual({ added: 1, updated: 0, skipped: [{ row: 3, why: '"soon" is not a full order date.' }] });
  expect(await p.ok("POST", `${at}/import`, { kind: "orders", rows: rows.slice(0, 2) })).toMatchObject({ added: 0, updated: 1 });
  const b = await p.ok("GET", at);
  expect(b.orders).toHaveLength(1);
  expect(b.orders[0].shipments.map((s: any) => s.amount)).toEqual([40_000, 60_000]);
  expect((await p.ok("POST", `${at}/import`, { kind: "quotes", rows: [{ quote: "Q1", customer: "Birch", date: "1/2/26", amount: "$500" }, { quote: "Q1", customer: "Birch", date: "1/2/26", amount: "$500" }] })).skipped).toHaveLength(1);
});

it("lists what is owed after the end, and counts an unclear order only when a person says so", async () => {
  const { p, at } = await make({ terms: { rates: [{ pct: 5 }], split: 100, earned: "shipped", pays: { days: 30, from: "month-end" }, tail: { orders: "silent" } } });
  await p.ok("POST", `${at}/orders`, order("1", { shipments: [{ shipped_on: "2026-01-20", invoice: "I-1", amount: 100_000 }] }));
  await p.ok("POST", `${at}/orders`, order("2"));
  await p.ok("POST", `${at}/quotes`, quote);
  await p.ok("PUT", `${at}/end`, ending);
  let { claim } = await p.ok("GET", at);
  expect([claim.owed, claim.decide]).toEqual([5000, 5000]);
  const key = claim.items.find((i: any) => i.group === "decide").id;
  await p.ok("PUT", `${at}/decisions`, { kind: "claim", key, choice: "in" });
  ({ claim } = await p.ok("GET", at));
  expect([claim.owed, claim.decide, claim.items.find((i: any) => i.id === key).chosen]).toEqual([10_000, 0, true]);
  await p.ok("POST", `${at}/payments`, { received_on: "2026-03-01", amount: 4000 });
  expect((await p.ok("GET", at)).claim).toMatchObject({ received: 4000, left: 6000 });
  expect((await p.call("POST", `${at}/payments`, { received_on: "2099-01-01", amount: 1 })).status).toBe(400);
});

it("makes a letter and a schedule that agree to the cent, marked as a draft", async () => {
  const { p, at } = await make({ agreement_date: "2020-01-02", contact: "Lee", words: { tail: "All orders received before the end are commissionable." } });
  await p.ok("POST", `${at}/orders`, order("1", { amount: 123_457, shipments: [{ shipped_on: "2026-02-05", invoice: "I-1", amount: 123_457 }] }));
  expect((await p.call("POST", `${at}/letters`, { agency: "Fairlane", signer: "Sam" })).status).toBe(400);
  await p.ok("PUT", `${at}/end`, { ...ending, law_state: "MD", law_fits: true });
  const { letter } = await p.ok("POST", `${at}/letters`, { agency: "Fairlane", signer: "Sam" }), text = async (kind: string) => (await pdfWords(new Uint8Array(await (await p.get(`/api/letters/${letter.id}/file?kind=${kind}`)).arrayBuffer()))).flatMap((x) => x.words.map((w) => w.text)).join(" ");
  const [l, s] = [await text("letter"), await text("schedule")];
  for (const t of [l, s]) { expect(t).toContain("$61.73"); expect(t).toContain("Draft for review by an attorney"); }
  expect(l).toContain("All orders received before the end are commissionable.");
  expect(l).toContain("Maryland");
  expect(l).not.toMatch(/fraud|theft|steal|stole|crime|criminal/i);
  expect(await (await p.get(`/api/letters/${letter.id}/file?kind=sheet`)).text()).toMatch(/Left to pay,+61\.73/);
  const change = (body: object) => p.call("PATCH", `/api/letters/${letter.id}`, body);
  expect((await change({ body: "Please pay what you owe us, whatever that comes to, very soon." })).status).toBe(400);
  const day = today({ id: p.ws });
  expect((await change({ answered_on: day })).status).toBe(400);
  expect((await change({ sent_on: day })).status).toBe(200);
  expect((await change({ body: `Another text that names $61.73 as the sum we ask for.` })).status).toBe(409);
  expect((await p.call("DELETE", `/api/letters/${letter.id}`)).status).toBe(409);
}, 30_000);

it("works out the law's most on what is still unpaid, on the claim and in the letter's files", async () => {
  const { p, at } = await make();
  await p.ok("POST", `${at}/orders`, order("1", { amount: 9_477_000, shipments: [{ shipped_on: "2026-02-05", invoice: "I-1", amount: 9_477_000 }] }));
  await p.ok("PUT", `${at}/end`, { ...ending, law_state: "MD", law_fits: true });
  const claimed = async () => (await p.ok("GET", at)).claim, letter = async () => {
    const { letter: l } = await p.ok("POST", `${at}/letters`, { agency: "Fairlane", signer: "Sam" }), file = (k: string) => p.get(`/api/letters/${l.id}/file?kind=${k}`), words = async (k: string) => (await pdfWords(new Uint8Array(await (await file(k)).arrayBuffer()))).flatMap((x) => x.words.map((w) => w.text)).join(" ");
    return { letter: await words("letter"), schedule: await words("schedule"), sheet: await (await file("sheet")).text() };
  };
  expect(await claimed()).toMatchObject({ owed: 473_850, overdue: 473_850, most: 1_421_550 });
  expect((await letter()).letter).toContain("up to $14,215.50 in place of the $4,738.50 that is still overdue");
  await p.ok("POST", `${at}/payments`, { received_on: today({ id: p.ws }), amount: 150_000 });
  expect(await claimed()).toMatchObject({ owed: 473_850, received: 150_000, left: 323_850, overdue: 323_850, most: 971_550, paidLate: 150_000 });
  const part = await letter();
  expect(part.letter).toContain("up to $9,715.50 in place of the $3,238.50 that is still overdue");
  for (const t of Object.values(part)) expect(t).not.toMatch(/14,?215/);
  expect(part.schedule).toMatch(/Left to pay \$3,238\.50/); expect(part.sheet).toMatch(/Left to pay,+3238\.5/);
  await p.ok("POST", `${at}/payments`, { received_on: "2026-03-01", amount: 323_850 });
  expect(await claimed()).toMatchObject({ left: 0, overdue: 0, most: 0 });
}, 30_000);

it("uses a state's law only when a person confirms that it fits", async () => {
  const { p, at } = await make();
  await p.ok("POST", `${at}/orders`, order("1"));
  await p.ok("PUT", `${at}/end`, { ...ending, law_state: "MD", law_fits: false });
  expect((await p.ok("GET", at)).claim).toMatchObject({ law: null, most: 0 });
  await p.ok("PUT", `${at}/end`, { ...ending, law_state: "MD", law_fits: true });
  expect((await p.ok("GET", at)).claim).toMatchObject({ law: "MD", owed: 5000 });
  const res = await p.call("PUT", `${at}/end`, { ...ending, law_state: "IL", law_fits: true });
  expect([res.status, (await res.json()).error]).toEqual([400, "law_state: We have not read that state's law"]);
  await p.ok("DELETE", `${at}/end`);
  expect((await p.ok("GET", at)).claim).toBeNull();
});

const stepped = { rates: [{ tiers: [{ upTo: 100_000, pct: 10 }, { upTo: null, pct: 5 }] }], split: 100, earned: "shipped", pays: { days: 30, from: "month-end" }, tail: { orders: "all" } };
const both = (no: string) => order(no, { amount: 200_000, shipments: ["a", "b"].map((x) => ({ shipped_on: "2026-02-05", invoice: `${no}${x}`, amount: 100_000 })) });
it("asks for no money on shipments of one day that are right in total", async () => {
  const { p, id, at } = await make({ terms: stepped }), nos = Array.from({ length: 12 }, (_, i) => `R${i + 1}`);
  for (const no of [...nos, "SHORT1"]) await p.ok("POST", `${at}/orders`, both(no));
  // The principal counted the second invoice first. SHORT1 is $20 short whichever came first.
  await statement(p, at, "2026-03-31", [...nos, "SHORT1"].flatMap((no) => [line(no, no === "SHORT1" ? 3000 : 5000, { invoice: `${no}a` }), line(no, 10_000, { invoice: `${no}b` })]));
  const b = await p.ok("GET", at), ask = askText(book({ id: p.ws, data: scoped(p.ws) }, id), "Fairlane");
  expect(b.short).toBe(2000); expect(b.results.filter((r: any) => r.order !== "SHORT1").every((r: any) => r.state === "right")).toBe(true);
  expect(ask).toContain("One entry looks short, $20.00 in all"); expect(ask).toContain("Order SHORT1"); expect(ask).not.toMatch(/Order R\d/);
  await p.ok("PUT", `${at}/end`, ending);
  const { letter } = await p.ok("POST", `${at}/letters`, { agency: "Fairlane", signer: "Sam" }), { letter: l } = await p.ok("GET", `/api/letters/${letter.id}`);
  expect(l.owed).toBe(2000); expect(l.body).toContain("$20.00"); expect(l.schedule.rows.map((r: any) => r.order)).toEqual(["SHORT1"]);
});
it("keeps shipments of one day and lines of one statement in the order they were added", async () => {
  const { p, id, at } = await make({ terms: stepped });
  for (let i = 0; i < 12; i++) await p.ok("POST", `${at}/orders`, both(`K${i}`));
  const b = book({ id: p.ws, data: scoped(p.ws) }, id);
  for (const o of b.orders) expect(b.checked.results.filter((r) => r.earning.orderId === o.id).map((r) => [r.earning.invoice, r.earning.commission])).toEqual([[`${o.no}a`, 10_000], [`${o.no}b`, 5000]]);
  expect(b.orders.map((o) => o.no)).toEqual(Array.from({ length: 12 }, (_, i) => `K${11 - i}`));
});
it("keeps the words and sums of a letter that was sent, whatever the claim says later", async () => {
  const { p, at } = await make({ terms: stepped });
  await p.ok("POST", `${at}/orders`, both("1")); await p.ok("PUT", `${at}/end`, ending);
  const { letter } = await p.ok("POST", `${at}/letters`, { agency: "Fairlane", signer: "Sam" }), url = `/api/letters/${letter.id}`;
  await p.ok("PATCH", url, { sent_on: today({ id: p.ws }) });
  const was = (await p.ok("GET", url)).letter; expect(was.owed).toBe(15_000);
  await p.ok("PATCH", at, principal("Orrin Pump", { terms: { ...stepped, rates: [{ pct: 1 }] } }));
  expect((await p.ok("GET", at)).claim.owed).toBe(2000);
  const now = (await p.ok("GET", url)).letter; expect([now.body, now.schedule, now.owed]).toEqual([was.body, was.schedule, was.owed]);
});
it("refuses two rates that begin on the same day, and asks to settle those already saved", async () => {
  const { p, id, at } = await make(), rates = [{ pct: 5 }, { customer: "Birch Supply", from: "2026-01-01", pct: 5 }, { customer: "birch supply", from: "2026-01-01", pct: 7 }], t = (r: object[]) => ({ ...stepped, rates: r });
  const no = await p.call("PATCH", at, principal("Orrin Pump", { terms: t(rates) }));
  expect(no.status).toBe(400); expect(JSON.stringify(await no.json())).toContain("Rate 2 (5%) and rate 3 (7%) are both for birch supply, and begin on the same day.");
  expect(JSON.stringify(await (await p.call("PATCH", at, principal("Orrin Pump", { terms: t([{ pct: 5 }, { pct: 6 }]) }))).json())).toContain("Rate 1 (5%) and rate 2 (6%) are both for all customers and products, and neither has a first day.");
  await p.ok("PATCH", at, principal("Orrin Pump", { terms: t([rates[1]!, { ...rates[2]!, from: "2026-02-01" }]) }));
  db().prepare("update principal set terms = ? where id = ?").run(JSON.stringify(t(rates)), id);
  await p.ok("POST", `${at}/orders`, order("1")); await statement(p, at, "2026-03-31", [line("1", 2500)]); await p.ok("PUT", `${at}/end`, ending);
  const b = await p.ok("GET", at);
  expect(b.short).toBe(0); expect(b.results[0]).toMatchObject({ state: "no-rate" }); expect(b.results[0].why[0]).toContain("5% and 7%"); expect(b.claim).toMatchObject({ owed: 0, left: 0 }); expect(b.claim.items[0]).toMatchObject({ group: "decide" });
  expect((await p.call("PUT", `${at}/decisions`, { kind: "claim", key: b.results[0].id, choice: "in" })).status).toBe(400);
  expect((await p.call("POST", `${at}/letters`, { agency: "Fairlane", signer: "Sam" })).status).toBe(409);
});
it("refuses terms that make no sense", async () => {
  const p = await signUp(), t = principal("x").terms, bad = async (terms: object) => (await p.post("/api/principals", { name: "x", terms: { ...t, ...terms } })).status;
  expect(await bad({ rates: [] })).toBe(400);
  expect(await bad({ rates: [{ pct: 101 }] })).toBe(400);
  expect(await bad({ rates: [{ customer: "Birch" }] })).toBe(400);
  expect(await bad({ rates: [{ tiers: [{ upTo: 100, pct: 5 }, { upTo: 50, pct: 4 }, { upTo: null, pct: 3 }] }] })).toBe(400);
  expect(await bad({ tail: { orders: "shipped-within" } })).toBe(400);
  expect(await bad({ rates: [{ tiers: [{ upTo: 100, pct: 5 }, { upTo: null, pct: 3 }] }] })).toBe(200);
});

it("fills the sample with finished work in every part", async () => {
  const g = new Browser(); await g.ok("POST", "/api/sample");
  const { principals } = await g.ok("GET", "/api/principals");
  expect(principals).toHaveLength(3);
  const hartwell = await g.ok("GET", `/api/principals/${principals.find((x: any) => x.name.startsWith("Hartwell")).id}`), orrin = await g.ok("GET", `/api/principals/${principals.find((x: any) => x.name.startsWith("Orrin")).id}`), gauge = await g.ok("GET", `/api/principals/${principals.find((x: any) => x.name.startsWith("Lindqvist")).id}`);
  expect(new Set(hartwell.results.map((r: any) => r.state))).toEqual(new Set(["right", "short", "missing", "not-due", "waiting"]));
  expect(gauge.short).toBe(0);
  expect(orrin.claim.owed).toBeGreaterThan(0); expect(orrin.claim.later).toBeGreaterThan(0); expect(orrin.claim.received).toBe(150_000); expect(orrin.claim.law).toBe("MD"); expect(orrin.claim.overdue).toBeGreaterThan(0); expect(orrin.claim.overdue).toBeLessThanOrEqual(orrin.claim.left); expect(orrin.claim.most).toBe(3 * orrin.claim.overdue);
  expect(orrin.claim.items.filter((i: any) => i.group === "out")).toHaveLength(1);
});

const words = async (r: Response) => (await pdfWords(new Uint8Array(await r.arrayBuffer()))).flatMap((x) => x.words.map((w) => w.text)).join(" ");
it("asks for commission that was paid and taken back, and never calls it paid", async () => {
  const { p, id, at } = await make(); await p.ok("POST", `${at}/orders`, order("1"));
  await statement(p, at, "2026-03-31", [line("1", 5000)]); await statement(p, at, "2026-04-30", [line("1", -5000, { sales: -100_000 }), line("99", -700, { customer: "Delmar" })]);
  let b = await p.ok("GET", at); expect(b.results[0]).toMatchObject({ state: "short", paid: 0, short: 5000 }); expect([b.short, b.taken_back]).toEqual([5000, 700]);
  const ask = () => askText(book({ id: p.ws, data: scoped(p.ws) }, id), "Fairlane"); expect(ask()).toContain("took back $7.00 that we can't match to an order: $7.00 on order 99");
  await p.ok("PUT", `${at}/end`, ending); const { letter } = await p.ok("POST", `${at}/letters`, { agency: "Fairlane", signer: "Sam" }), l = (await p.ok("GET", `/api/letters/${letter.id}`)).letter;
  expect(l.owed).toBe(5000); expect(l.body).toContain("took back $7.00 that we can't match");
  const key = b.loose.find((x: any) => x.why === "taken back").line.id; await p.ok("PUT", `${at}/decisions`, { kind: "short", key, choice: "settled", note: "Freight" });
  b = await p.ok("GET", at); expect(b.taken_back).toBe(0); expect(ask()).not.toContain("took back"); await p.ok("PUT", `${at}/decisions`, { kind: "short", key, choice: null }); expect((await p.ok("GET", at)).taken_back).toBe(700);
});
it("asks about a name close to a listed one, and keeps the answer when the agreement is saved again", async () => {
  const t = { rates: [{ pct: 5 }, { customer: "Fern Supply", pct: 7 }], split: 100, earned: "shipped", pays: { days: 30, from: "month-end" }, tail: { orders: "all" } }, { p, at } = await make({ terms: t });
  await p.ok("POST", `${at}/orders`, order("1", { customer: "Fern Supply Co." })); await statement(p, at, "2026-03-31", [line("1", 5000, { customer: "Fern Supply Co." })]);
  expect(await p.ok("GET", at)).toMatchObject({ short: 0, results: [{ state: "no-rate" }], names: [{ what: "customer", name: "Fern Supply Co.", as: "Fern Supply", orders: 1 }] });
  const say = (same: boolean | null, as = "Fern Supply") => p.call("PUT", `${at}/names`, { what: "customer", name: "Fern Supply Co.", same, as });
  expect((await say(true, "Nobody")).status).toBe(400); expect((await say(true)).status).toBe(200);
  await p.ok("PATCH", at, principal("Orrin Pump", { terms: t })); expect(await p.ok("GET", at)).toMatchObject({ short: 2000, results: [{ state: "short" }], names: [] });
  await say(false); expect((await p.ok("GET", at)).results[0].state).toBe("right"); await say(null); expect((await p.ok("GET", at)).names).toHaveLength(1);
});
it("keeps money that is not due yet out of what is asked for", async () => {
  const { p, at } = await make(), now = today({ id: p.ws }), due = addDays(monthEnd(now), 30);
  await p.ok("POST", `${at}/orders`, order("1", { placed_on: "2026-01-10", shipments: [{ shipped_on: now, invoice: "N", amount: 100_000 }] })); await p.ok("PUT", `${at}/end`, ending);
  expect((await p.ok("GET", at)).claim).toMatchObject({ owed: 0, left: 0, not_due: 5000, items: [{ group: "due", due }] });
  expect((await p.call("POST", `${at}/letters`, { agency: "Fairlane", signer: "Sam" })).status).toBe(409);
  await p.ok("POST", `${at}/orders`, order("2")); const { letter } = await p.ok("POST", `${at}/letters`, { agency: "Fairlane", signer: "Sam" }), file = (k: string) => p.get(`/api/letters/${letter.id}/file?kind=${k}`);
  const text = await words(await file("letter")); expect(text).toContain("Please pay $50.00 by"); expect(text).toContain("worth $50.00, that is earned but not due yet");
  const s = await words(await file("schedule")); expect(s).toMatch(/Owed now \$50\.00/); expect(s).toMatch(/Earned, not due yet \$50\.00/); expect(await (await file("sheet")).text()).toMatch(/"Earned, not due yet",2?1?,?/);
}, 30_000);
