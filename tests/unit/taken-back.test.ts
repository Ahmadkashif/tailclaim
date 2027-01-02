import { describe, expect, it } from "vitest";
import { alone, check } from "../../src/engine/check.ts";
import { claim } from "../../src/engine/claim.ts";
import { earnings, nearFor, rateFor } from "../../src/engine/commission.ts";
import { close } from "../../src/engine/names.ts";
import type { Line, Order, Terms } from "../../src/engine/types.ts";

const terms = (t: Partial<Terms> = {}): Terms => ({ rates: [{ pct: 5 }], split: 100, earned: "shipped", pays: { days: 30, from: "month-end" }, tail: { orders: "all" }, ...t });
const ship = (id: string, date: string, amount: number, invoice = `INV-${id}`) => ({ id, date, amount, invoice, paidOn: null });
const order = (o: Partial<Order> = {}): Order => ({ id: "o1", no: "A1", customer: "Acme", product: "", placed: "2026-08-20", amount: 1_000_000, shipments: [ship("a", "2026-09-10", 1_000_000)], ...o });
const line = (commission: number, l: Partial<Line> = {}): Line => ({ id: String(Math.random()), date: "2026-10-31", order: "A1", invoice: "INV-a", customer: "Acme", sales: 1_000_000, pct: 5, commission, ...l });
const go = (ls: Line[], o = [order()], t = terms(), through = "2026-11-30") => check(o.flatMap((x) => earnings(t, x)), ls, through);
const end = (o: Order[], t: Terms, ls: Line[], today: string) => claim({ terms: t, orders: o, quotes: [], results: go(ls, o, t).results, ending: { end: "2026-10-31", by: "principal", noticeDays: null, noticeEnd: null, handledMoney: false }, state: null, today });

describe("commission that was paid and then taken back", () => {
  it("is not received: the order is short and the claim asks for it", () => {
    for (const back of [{}, { sales: -1_000_000 }, { sales: null }, { invoice: "" }, { order: "" }]) {
      const ls = [line(50_000), line(-50_000, { date: "2026-11-30", ...back })], c = go(ls);
      expect(c.results[0]).toMatchObject({ state: "short", paid: 0, short: 50_000 }); expect(c.results[0]!.why).toEqual(["$500.00 of commission was taken back, and no return on the order explains it."]);
      expect(end([order()], terms(), ls, "2026-12-15")).toMatchObject({ owed: 50_000 });
    }
  });
  it("comes right when it is paid again, and when a return explains it", () => {
    expect(go([line(50_000), line(-50_000), line(50_000)]).results[0]).toMatchObject({ state: "right", why: [] }); expect(go([line(50_000), line(-50_000), line(50_000)]).loose).toEqual([]);
    const o = order({ shipments: [ship("a", "2026-09-10", 1_000_000), ship("b", "2026-10-02", -200_000, "")] });
    expect(go([line(50_000), line(-10_000, { invoice: "", sales: -200_000 })], [o]).results.map((r) => r.state)).toEqual(["right", "right"]);
  });
  it("is a loss when a return is taken off twice", () => {
    const o = order({ shipments: [ship("a", "2026-09-10", 1_000_000), ship("b", "2026-10-02", -200_000, "R1")] }), r = line(-10_000, { invoice: "R1", sales: -200_000 });
    expect(go([line(50_000), r, { ...r, id: "again" }], [o])).toMatchObject({ short: 10_000, loose: [] });
  });
  it("is no loss when only the second of two equal payments was taken back", () => {
    const c = go([line(50_000), line(50_000), line(-50_000)]); expect(c.results[0]!.state).toBe("right"); expect(c.loose.map((l) => l.why)).toEqual(["twice, then back", "twice, then back"]);
    expect(go([line(50_000), line(50_000), line(-50_000), line(-50_000)]).short).toBe(50_000);
  });
  it("comes off the part shipment it was paid on", () => {
    const o = order({ shipments: [ship("a", "2026-09-10", 400_000), ship("b", "2026-09-20", 600_000)] });
    const c = go([line(20_000, { sales: 400_000 }), line(30_000, { invoice: "INV-b", sales: 600_000 }), line(-30_000, { invoice: "", sales: null })], [o]);
    expect(c.results.map((r) => [r.state, r.short])).toEqual([["right", 0], ["short", 30_000]]);
  });
  it("stays visible when no order fits, and names the one it may be", () => {
    const c = go([line(50_000), line(-50_000, { order: "", invoice: "" })]); expect(c.loose).toMatchObject([{ why: "taken back", near: ["o1:a"] }]);
  });
  it("keeps what else was wrong with the payment", () => expect(go([line(40_000), line(-40_000)]).results[0]!.why).toEqual(["$400.00 of commission was taken back, and no return on the order explains it.", "It was paid at 4%. The agreement gives 5%."]));
});

describe("a name written another way", () => {
  const fern = terms({ rates: [{ pct: 5 }, { customer: "Fern Supply", pct: 7 }] }), o = (customer: string) => [order({ customer })];
  it("is asked about, and nothing is right before the answer", () => {
    for (const name of ["Fern Supply Co.", "FERN SUPPLY, INC", "Fern Suply", "FernSupply", "Supply Fern", "Fern Supply of Ohio", "The Fern Supply Company", "Fern Sup."]) {
      const r = go([line(50_000, { customer: name })], o(name), fern).results[0]!; expect([name, r.state, r.short]).toEqual([name, "no-rate", 0]); expect(r.why[0]).toBe(`"${name}" looks like "Fern Supply" in the agreement, which has its own rate. Say whether they are the same customer.`);
      expect(end(o(name), fern, [line(50_000, { customer: name })], "2026-12-15").items).toMatchObject([{ group: "decide", unpaid: 0 }]);
    }
  });
  it("takes the customer's rate after a yes, and the general rate after a no", () => {
    const said = (as: string | null) => ({ ...fern, names: [{ what: "customer" as const, name: "Fern Supply Co.", as }] });
    expect(go([line(50_000)], o("FERN SUPPLY CO"), said("Fern Supply")).results[0]).toMatchObject({ state: "short", short: 20_000 });
    expect(go([line(50_000)], o("Fern Supply Co."), said(null)).results[0]!.state).toBe("right");
    // The agreement names it no more, so the answer no longer holds.
    expect(nearFor({ ...said("Fern Supply"), rates: [{ pct: 5 }, { customer: "Fern Supplies", pct: 7 }] }, "Fern Supply Co.", "", "2026-09-01")).not.toBeNull();
  });
  it("is the same for a product", () => { const t = terms({ rates: [{ pct: 5 }, { product: "Valves", pct: 7 }] }); expect(nearFor(t, "Acme", "Valve", "2026-09-01")).toEqual({ what: "product", name: "Valve", as: "Valves" }); expect(nearFor(t, "Acme", "Pumps", "2026-09-01")).toBeNull(); });
  it("is not asked when the names agree, when the rate is the same, or for a clearly other name", () => {
    for (const n of ["fern supply", "Fern  Supply.", "Corbin Mills", "Birch Supply", "Fern Industrial", ""]) expect([n, nearFor(fern, n, "", "2026-09-01")]).toEqual([n, null]);
    expect(nearFor(terms({ rates: [{ pct: 5 }, { customer: "Fern Supply", pct: 5 }] }), "Fern Supply Co.", "", "2026-09-01")).toBeNull();
    expect(close("Store 12", "Store 14")).toBe(false); expect(rateFor(fern, "Fern Supply", "", "2026-09-01")?.pct).toBe(7);
  });
  it("holds back the rate check on a line without an order too", () => expect(alone(fern, line(50_000, { customer: "Fern Supply Co." }))).toBeNull());
});

describe("nothing is owed now before its day", () => {
  const o = [order({ shipments: [ship("a", "2026-10-20", 1_000_000)] })], at = (today: string, t = terms()) => { const c = end(o, t, [], today); return [c.owed, c.notDue, c.items[0]!.group]; };
  it("the day before, on the day and after it", () => { expect(at("2026-11-29")).toEqual([0, 50_000, "due"]); expect(at("2026-11-30")).toEqual([50_000, 0, "owed"]); expect(at("2026-12-01")).toEqual([50_000, 0, "owed"]); });
  it("counts at once when the agreement names no day", () => expect(at("2026-11-01", terms({ pays: null }))).toEqual([50_000, 0, "owed"]));
  it("also after a person counted it in, and a payment before the day comes off it later", () => {
    const t = terms({ tail: { orders: "silent" } }), late = [order({ shipments: [ship("a", "2026-11-05", 1_000_000)] })], x = { terms: t, orders: late, quotes: [], results: go([], late, t).results, ending: { end: "2026-10-31", by: "principal" as const, noticeDays: null, noticeEnd: null, handledMoney: false }, state: null, choices: { "o1:a": "in" as const }, payments: [{ on: "2026-11-20", amount: 20_000 }] };
    expect(claim({ ...x, today: "2026-12-01" })).toMatchObject({ owed: 0, notDue: 50_000, items: [{ group: "due", left: 30_000 }] }); expect(claim({ ...x, today: "2026-12-30" })).toMatchObject({ owed: 50_000, items: [{ group: "owed", left: 30_000 }] });
  });
});
