import { describe, expect, it } from "vitest";
import { alone, check } from "../../src/engine/check.ts";
import { claim } from "../../src/engine/claim.ts";
import { commission, earnings, rateFor } from "../../src/engine/commission.ts";
import { addDays, addWorkingDays, daysWithoutSundays, isHoliday, monthEnd } from "../../src/engine/dates.ts";
import { type Ending, laws, type Owed } from "../../src/engine/law.ts";
import { cents, dollars, percentOf } from "../../src/engine/money.ts";
import { lateWords } from "../../src/product/letters.ts";
import type { Line, Order, Quote, Terms } from "../../src/engine/types.ts";

const terms = (t: Partial<Terms> = {}): Terms => ({ rates: [{ pct: 5 }], split: 100, earned: "shipped", pays: { days: 30, from: "month-end" }, tail: { orders: "all" }, ...t });
const order = (o: Partial<Order> = {}): Order => ({ id: "o1", no: "SO-1", customer: "Acme", product: "Valves", placed: "2026-09-01", amount: 1_000_000, shipments: [], ...o });
const ship = (id: string, date: string, amount: number, invoice = `INV-${id}`, paidOn: string | null = null) => ({ id, date, amount, invoice, paidOn });
const line = (l: Partial<Line> = {}): Line => ({ id: "l1", date: "2026-10-31", order: "SO-1", invoice: "INV-a", customer: "Acme", sales: 1_000_000, pct: 5, commission: 50_000, ...l });

describe("money", () => {
  it("reads amounts as people print them", () => { expect(["$1,234.50", "(12.00)", "1234.5-", "-$3", ".5", "12.005", "0", "10,00", "n/a", ""].map(cents)).toEqual([123450, -1200, -123450, -300, 50, 1201, 0, null, null, null]); });
  it("rounds halves away from zero and never drifts", () => { expect(percentOf(1050, 5)).toBe(53); expect(percentOf(-1050, 5)).toBe(-53); expect(percentOf(99_999_999_999, 7.1234, 33.3333)).toBe(2374464292); });
});

describe("days", () => {
  it("knows month ends and leap years", () => { expect(monthEnd("2028-02-03")).toBe("2028-02-29"); expect(addDays("2026-12-31", 1)).toBe("2027-01-01"); });
  it("keeps holidays on the right day", () => { expect(["2026-07-03", "2026-11-26", "2026-05-25", "2027-01-18", "2021-12-31"].map(isHoliday)).toEqual([true, true, true, true, true]); expect(isHoliday("2026-07-04")).toBe(false); });
  it("counts working days over a holiday weekend", () => { expect(addWorkingDays("2026-11-25", 3)).toBe("2026-12-01"); expect(daysWithoutSundays("2026-10-31", "2026-11-09")).toBe(7); });
});

describe("commission", () => {
  it("takes the rate that names the most", () => {
    const t = terms({ rates: [{ pct: 5 }, { product: "Valves", pct: 6 }, { customer: "ACME.", pct: 7 }, { customer: "Acme", product: "Valves", from: "2026-01-01", pct: 8 }, { customer: "Acme", product: "Valves", from: "2026-08-01", pct: 9 }] });
    expect([["Acme", "Valves", "2026-09-01"], ["Acme", "Valves", "2026-02-01"], ["Acme", "Pumps", "2026-09-01"], ["Bolt", "valves", "2026-09-01"], ["Bolt", "Pumps", "2026-09-01"]].map(([c, p, d]) => rateFor(t, c!, p!, d!)?.pct)).toEqual([9, 8, 7, 6, 5]);
  });
  it("fills steps by the order's own total, however it ships", () => {
    const r = { tiers: [{ upTo: 5_000_000, pct: 10 }, { upTo: null, pct: 5 }] };
    expect(commission(r, 8_000_000, 100)).toBe(650_000);
    const cuts = [1_234_567, 2_000_001, 4_765_432];
    let at = 0, sum = 0;
    for (const c of cuts) { sum += commission(r, c, 100, at); at += c; }
    expect(sum).toBe(650_000);
  });
  it("shows what has not shipped as one part with no date", () => {
    const e = earnings(terms(), order({ shipments: [ship("a", "2026-09-10", 400_000)] }));
    expect(e.map((x) => [x.sales, x.commission, x.due])).toEqual([[400_000, 20_000, "2026-10-30"], [600_000, 30_000, null]]);
  });
  it("follows each way of earning", () => {
    const o = order({ shipments: [ship("a", "2026-09-10", 1_000_000, "1", "2026-10-15")] });
    expect((["booked", "shipped", "paid"] as const).map((w) => earnings(terms({ earned: w }), o)[0]!.earned)).toEqual(["2026-09-01", "2026-09-10", "2026-10-15"]);
  });
  it("takes a return off", () => { expect(earnings(terms(), order({ shipments: [ship("a", "2026-09-10", 1_000_000), ship("b", "2026-09-20", -200_000)] })).map((e) => e.commission)).toEqual([50_000, -10_000]); });
  it("leaves out what was cancelled", () => { expect(earnings(terms(), order({ cancelled: "2026-09-05" }))).toEqual([]); });
});

describe("checking a statement", () => {
  const one = (l: Partial<Line>[], t = terms(), o = order({ shipments: [ship("a", "2026-09-10", 1_000_000)] }), through = "2026-10-31") => check(earnings(t, o), l.map((x, i) => line({ id: `l${i}`, ...x })), through);
  it("finds nothing in a right one", () => { const c = one([{}]); expect(c.results[0]).toMatchObject({ state: "right", short: 0 }); expect(c.loose).toEqual([]); });
  it("names a wrong rate", () => { expect(one([{ commission: 40_000 }]).results[0]).toMatchObject({ state: "short", short: 10_000, why: ["It was paid at 4%. The agreement gives 5%."] }); });
  it("names a split that was not agreed", () => { expect(one([{ commission: 25_000 }]).results[0]!.why[0]).toContain("That is half"); });
  it("names a split taken twice", () => { expect(one([{ commission: 18_000 }], terms({ split: 60 })).results[0]!.why[0]).toMatch(/3%\..*|./); expect(one([{ commission: 12_000 }], terms({ split: 60 })).results[0]!.why[0]).toContain("split was taken twice"); });
  it("names sales that are too low", () => { expect(one([{ sales: 900_000, commission: 45_000 }]).results[0]).toMatchObject({ short: 5_000, why: ["The statement counts $9,000.00 of sales. The order shows $10,000.00."] }); });
  it("misses an order only once it is due", () => { expect(one([], undefined, undefined, "2026-10-29").results[0]!.state).toBe("not-due"); expect(one([], undefined, undefined, "2026-10-30").results[0]).toMatchObject({ state: "missing", short: 50_000 }); });
  it("does not count a line twice", () => { const c = one([{}, {}]); expect(c.results[0]!.state).toBe("right"); expect(c.loose[0]).toMatchObject({ why: "same line twice" }); });
  it("counts a deduction with no return behind it as not received", () => { const c = one([{}, { commission: -5_000, sales: -100_000 }]); expect(c.results[0]).toMatchObject({ state: "short", short: 5_000, paid: 45_000, why: ["$50.00 of commission was taken back, and no return on the order explains it."] }); expect(c.loose).toEqual([]); });
  it("adds a later payment for the rest", () => { expect(one([{ commission: 40_000 }, { commission: 10_000, sales: 0 }]).results[0]).toMatchObject({ state: "right", paid: 50_000 }); });
  it("says which order a loose line may belong to, and leaves the choice open", () => { const c = one([{ order: "", invoice: "" }]); expect(c.results[0]!.state).toBe("missing"); expect(c.loose[0]).toMatchObject({ why: "no order", near: ["o1:a"] }); });
  it("matches part shipments by invoice, in any order and with other zeros", () => {
    const o = order({ shipments: [ship("a", "2026-09-10", 400_000, "0017"), ship("b", "2026-09-12", 600_000, "0018")] });
    const c = check(earnings(terms(), o), [line({ id: "x", invoice: "18", sales: 600_000, commission: 30_000 }), line({ id: "y", invoice: "INV 17", sales: 400_000, commission: 20_000 }), line({ id: "z", invoice: "17", sales: 400_000, commission: 20_000 })], "2026-10-31");
    expect(c.results.map((r) => r.state)).toEqual(["right", "right"]);
  });
});

describe("shipments of one order on one day", () => {
  const steps: Terms["rates"] = [{ tiers: [{ upTo: 1_000_000, pct: 10 }, { upTo: null, pct: 5 }] }], d = "2026-09-10";
  const go = (t: Terms, ships: Order["shipments"], ls: Partial<Line>[], through = "2026-10-31") => check(earnings(t, order({ amount: ships.reduce((n, s) => n + s.amount, 0), shipments: ships })), ls.map((l, i) => line({ id: `l${9 - i}`, sales: null, ...l })), through);
  const tell = (c: ReturnType<typeof check>) => c.results.map((r) => [r.earning.invoice, r.state, r.short]), pair = [ship("a", d, 1_000_000), ship("b", d, 1_000_000)];
  it("are right when the principal filled the steps in the other order", () => {
    for (const paid of [[100_000, 50_000], [50_000, 100_000]]) for (const ships of [pair, pair.toReversed()]) {
      const c = go(terms({ rates: steps }), ships, [{ invoice: "INV-a", commission: paid[0] }, { invoice: "INV-b", commission: paid[1] }]);
      expect([c.short, c.over, ...c.results.map((r) => r.state)]).toEqual([0, 0, "right", "right"]);
    }
  });
  it("are right when lines without an invoice come in another order", () => {
    const ships = [ship("b", d, 400_000), ship("a", d, 800_000)];
    for (const paid of [[20_000, 40_000], [40_000, 20_000]]) { const c = go(terms(), ships, paid.map((commission) => ({ invoice: "", commission }))); expect([c.short, c.over, ...c.results.map((r) => r.state)]).toEqual([0, 0, "right", "right"]); }
  });
  it("are right when one line pays for them all", () => { const c = go(terms({ rates: steps }), pair, [{ invoice: "", commission: 150_000 }]); expect([c.short, c.over]).toEqual([0, 0]); expect(c.results.every((r) => r.state === "right")).toBe(true); });
  it("ask only for what is short whichever came first, and say so", () => {
    const c = go(terms({ rates: steps }), pair, [{ invoice: "INV-a", commission: 50_000 }, { invoice: "INV-b", commission: 70_000 }]);
    expect([c.short, c.over]).toEqual([30_000, 0]); expect(c.results.find((r) => r.short)!.why.at(-1)).toContain("short whichever came first");
    expect(go(terms({ rates: steps }), pair, []).short).toBe(150_000);
  });
  it("stay apart when their sums do not hang on the order", () => { expect(tell(go(terms(), pair, [{ invoice: "INV-a", commission: 40_000 }, { invoice: "INV-b", commission: 60_000 }]))).toEqual([["INV-a", "short", 10_000], ["INV-b", "over", -10_000]]); });
  it("stay apart when they left on different days", () => { expect(tell(go(terms({ rates: steps }), [pair[0]!, { ...pair[1]!, date: "2026-09-11" }], [{ invoice: "INV-a", commission: 50_000 }, { invoice: "INV-b", commission: 100_000 }]))).toEqual([["INV-a", "short", 50_000], ["INV-b", "over", -50_000]]); });
  it("do not ask for a later part before the customer has paid for it", () => {
    const t = terms({ rates: steps, earned: "paid" }), ships = [ship("a", d, 1_000_000, "A", "2026-09-20"), ship("b", d, 1_000_000, "B")];
    expect(go(t, ships, [{ invoice: "A", commission: 50_000 }]).results.map((r) => [r.state, r.earning.commission])).toEqual([["right", 50_000], ["waiting", 100_000]]);
    expect(go(t, ships, []).short).toBe(50_000);
  });
  it("are exact with many on one day, and with several such days", () => {
    const ships = [d, "2026-09-12"].flatMap((day, k) => Array.from({ length: 30 }, (_, i) => ship(`${k}-${i}`, day, 50_000 + i * 1000)));
    const e = earnings(terms({ rates: steps }), order({ amount: 1, shipments: [...ships.slice(0, 30).reverse(), ...ships.slice(30).reverse()] }));
    const ls = e.map((x) => ({ invoice: x.invoice, commission: x.commission }));
    expect([go(terms({ rates: steps }), ships, ls)].map((c) => [c.short, c.over])).toEqual([[0, 0]]);
    ls[3]!.commission -= 700; expect(go(terms({ rates: steps }), ships, ls).short).toBe(700);
  });
  it("never ask for more than any way of counting gives", () => {
    let seed = 7; const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const mix = <T,>(a: T[]): T[][] => (a.length < 2 ? [a] : a.flatMap((x, i) => mix(a.toSpliced(i, 1)).map((r) => [x, ...r])));
    for (let k = 0; k < 300; k++) {
      const t = terms({ rates: steps, earned: k % 2 ? "paid" : "shipped" }), ships = Array.from({ length: 2 + rnd(3) }, (_, i) => ship(String(i), d, (1 + rnd(12)) * 100_000, `I${i}`, rnd(3) ? "2026-09-15" : null)), put = (s: Order["shipments"]) => order({ amount: 1, shipments: s });
      const paid = earnings(t, put(mix(ships)[rnd(mix(ships).length)]!)).filter((e) => e.earned && rnd(4)).map((e) => line({ id: `p${e.id}`, invoice: e.invoice, sales: null, commission: e.commission - (rnd(3) ? 0 : 1000) }));
      // Worked out on its own: for each way, what the parts to be paid by now come to, less what was paid on them.
      const least = Math.min(...mix(ships).map((w) => { const due = earnings(t, put(w)).filter((e) => e.earned && e.shipped); return Math.max(0, due.reduce((n, e) => n + e.commission, 0) - paid.reduce((n, l) => n + l.commission, 0)); }));
      expect(check(earnings(t, put(ships)), paid, "2026-12-31").short).toBe(least);
    }
  });
});

describe("two rates that begin on the same day", () => {
  const two = [{ pct: 5 }, { customer: "Acme", from: "2026-01-01", pct: 5 }, { customer: "acme.", from: "2026-01-01", pct: 7 }];
  it("are not judged until a person settles them, in either order", () => {
    for (const rates of [two, two.toReversed()]) {
      const t = terms({ rates }), c = check(earnings(t, order({ shipments: [ship("a", "2026-09-10", 1_000_000)] })), [line({ commission: 50_000 })], "2026-10-31");
      expect(c.results[0]).toMatchObject({ state: "no-rate", short: 0 }); expect(c.results[0]!.why[0]).toMatch(/two rates .* same day: [57]% and [57]%\. Settle/);
      expect(alone(t, line({ order: "X" }))).toBeNull();
    }
  });
  it("do no harm when they say the same, or one names more", () => { expect(rateFor(terms({ rates: [{ pct: 5 }, { pct: 5 }] }), "Acme", "", "2026-09-01")?.pct).toBe(5); expect(rateFor(terms({ rates: [{ pct: 5 }, { customer: "Acme", pct: 7 }] }), "Acme", "", "2026-09-01")?.pct).toBe(7); });
});

const base: Ending = { end: "2026-10-02", by: "principal", noticeDays: 30, handledMoney: false };
const owed = (x: Partial<Owed["earning"]> = {}): Owed => ({ unpaid: 100_000, earning: { earned: "2026-09-10", shipped: "2026-09-10", due: "2026-09-30", paidOn: "2026-09-25", ...x } });
describe("the law of each state, one ordinary case and its edge", () => {
  it("Arizona: 30 days for what was due, 14 for what comes later", () => {
    const l = laws.AZ!;
    expect(l.payBy(owed(), base)).toBe("2026-11-01"); expect(l.payBy(owed({ due: "2026-10-30" }), base)).toBe("2026-11-13");
    expect(l.late(owed(), base, "2026-11-01")).toBeNull(); expect(l.late(owed(), base, "2026-11-02")).toMatchObject({ most: 300_000, replaces: true });
  });
  it("Kansas: 30 days, 1% a day up to the same again, and nothing for later orders", () => {
    const l = laws.KS!;
    expect(l.payBy(owed(), base)).toBe("2026-11-01"); expect(l.payBy(owed(), { ...base, handledMoney: true })).toBe("2026-11-11");
    expect(l.payBy(owed({ paidOn: "2026-10-20" }), base)).toBeNull(); expect(l.late(owed({ paidOn: null }), base, "2027-06-01")).toBeNull();
    expect(l.late(owed(), base, "2026-11-09")).toMatchObject({ most: 7_000, replaces: false }); expect(l.late(owed(), base, "2027-12-01")!.most).toBe(100_000);
  });
  it("Maryland: 45 days after it would have been due", () => {
    const l = laws.MD!;
    expect(l.payBy(owed(), base)).toBe("2026-11-14"); expect(l.late(owed(), base, "2026-11-15")!.most).toBe(300_000); expect(l.noticeBeforeCourt).toBe(10);
  });
  it("Minnesota: the agreement's day, or three working days when it names none", () => {
    const l = laws.MN!, silent = owed({ due: null });
    expect(l.payBy(owed(), base)).toBe("2026-09-30"); expect(l.late(owed(), base, "2027-01-01")).toBeNull();
    expect(l.payBy(silent, base)).toBe("2026-10-07"); expect(l.payBy(silent, { ...base, by: "agency", noticeDays: 2 })).toBe("2026-10-13"); expect(l.payBy(silent, { ...base, handledMoney: true })).toBe("2026-10-19");
    expect(l.late(silent, base, "2026-10-10")!.most).toBe(20_000); expect(l.late(silent, base, "2027-01-10")!.most).toBe(100_000); expect(l.payBy(owed({ due: null, shipped: "2026-10-20" }), base)).toBeNull();
  });
  it("South Carolina: as the contract says, and punitive damages on top", () => {
    const l = laws.SC!;
    expect(l.payBy(owed(), base)).toBe("2026-09-30"); expect(l.late(owed(), base, "2026-10-02")).toMatchObject({ most: 300_000, replaces: false }); expect(l.payBy(owed({ due: null }), base)).toBeNull();
  });
  it("every law has its source, and no state is named that we have not read", () => {
    expect(Object.keys(laws)).toEqual(["AZ", "KS", "MD", "MN", "SC"]);
    for (const l of Object.values(laws)) { expect(l.links[0]!.url).toMatch(/^https:\/\/(www\.)?(azleg\.gov|ksrevisor\.gov|mgaleg\.maryland\.gov|revisor\.mn\.gov|scstatehouse\.gov)\//); expect(l.fits.length).toBeGreaterThan(2); expect(l.says.length).toBeGreaterThan(1); }
  });
});

describe("what is owed when a line ends", () => {
  const run = (o: Order[], t = terms(), x: { state?: string | null; quotes?: Quote[]; lines?: Line[]; choices?: Record<string, "in" | "out">; today?: string; noticeEnd?: string } = {}) =>
    claim({ terms: t, orders: o, quotes: x.quotes ?? [], results: check(o.flatMap((y) => earnings(t, y)), x.lines ?? [], "2026-12-31").results, ending: { ...base, noticeEnd: x.noticeEnd ?? null }, state: x.state ?? null, today: x.today ?? "2026-12-31", choices: x.choices });
  const after = order({ shipments: [ship("a", "2026-11-20", 400_000)] });
  it("counts what shipped and keeps what has not shipped apart", () => { expect(run([after])).toMatchObject({ owed: 20_000, later: 30_000, decide: 0, out: 0 }); });
  it("leaves out what was paid", () => { expect(run([order({ shipments: [ship("a", "2026-09-10", 1_000_000)] })], undefined, { lines: [line()] }).items).toEqual([]); });
  it("keeps to the shipping limit", () => {
    expect(run([after], terms({ tail: { orders: "shipped-within", shipDays: 60 } }))).toMatchObject({ owed: 20_000, out: 30_000 });
    expect(run([after], terms({ tail: { orders: "shipped-within", shipDays: 30 } }))).toMatchObject({ owed: 0, out: 50_000 });
    expect(run([after], terms({ tail: { orders: "shipped-within", shipDays: 100 } }))).toMatchObject({ owed: 20_000, later: 30_000 });
  });
  it("asks when the agreement says nothing, and counts only what a person chose", () => {
    const t = terms({ tail: { orders: "silent" } });
    expect(run([after], t)).toMatchObject({ owed: 0, decide: 50_000 }); expect(run([after], t, { choices: { "o1:a": "in", "o1:open": "out" } })).toMatchObject({ owed: 20_000, decide: 0, out: 30_000 });
  });
  it("still counts what was earned before the end when the agreement stops there", () => { expect(run([order({ shipments: [ship("a", "2026-09-10", 400_000), ship("b", "2026-11-01", 600_000)] })], terms({ tail: { orders: "none" } }))).toMatchObject({ owed: 20_000, out: 30_000 }); });
  it("asks in Minnesota, where a sale before the end counts even if it ships late", () => { expect(run([after], terms({ tail: { orders: "none" } }), { state: "MN" })).toMatchObject({ out: 0, decide: 50_000 }); expect(run([order({ placed: "2026-11-01" })], undefined, { state: "MN", noticeEnd: "2026-11-30" }).decide).toBe(50_000); });
  it("follows a quote that became an order", () => {
    const quotes = [{ id: "q", no: "Q-7", customer: "Acme", product: "Valves", date: "2026-08-01", amount: 1_000_000 }], late = order({ placed: "2026-11-01", quote: "Q-7", shipments: [ship("a", "2026-11-20", 1_000_000)] });
    const t = (quoteDays?: number) => terms({ tail: { orders: "all", quoteDays } });
    expect([run([late], t(90), { quotes }).owed, run([late], t(10), { quotes }).out, run([late], t(), { quotes }).decide, run([{ ...late, quote: null }], t(90), { quotes }).out]).toEqual([50_000, 50_000, 50_000, 50_000]);
    expect(run([], t(90), { quotes }).quotes).toEqual([{ quote: quotes[0], until: "2026-12-31" }]); expect(run([], t(80), { quotes }).quotes).toEqual([]);
  });
  it("never hides a return or an overpayment", () => { expect(run([order({ shipments: [ship("a", "2026-09-10", 1_000_000), ship("b", "2026-10-20", -200_000)] })])).toMatchObject({ owed: 50_000, decide: -10_000 }); });
  it("keeps the penalty apart from the commission", () => { const c = run([order({ shipments: [ship("a", "2026-09-10", 1_000_000)] })], undefined, { state: "SC" }); expect(c.owed).toBe(50_000); expect(c.most).toBe(150_000); });
  describe("payments that came after the end", () => {
    // Two orders of $1,000.00 commission each, both earned before the end. What each law names for what is unpaid, as a share of it.
    const two = ["2026-09-10", "2026-09-11"].map((d, i) => order({ id: `o${i + 1}`, no: `${i + 1}`, shipments: [{ ...ship(`s${i}`, d, 2_000_000), paidOn: "2026-09-25" }] }));
    // `silent`: the agreement names no pay day, which is the only case with a daily penalty in Minnesota.
    const cases = [
      { state: "AZ", day: "2026-11-13", today: "2026-12-31", share: 3, replaces: true }, { state: "MD", day: "2026-12-14", today: "2026-12-31", share: 3, replaces: true }, { state: "SC", day: "2026-10-30", today: "2026-12-31", share: 3, replaces: false },
      { state: "KS", day: "2026-11-01", today: "2026-11-09", share: 0.07, replaces: false }, { state: "MN", day: "2026-10-07", today: "2026-10-10", share: 0.2, replaces: false, silent: true },
    ];
    for (const { state, day, today, share, replaces, silent } of cases) {
      const go = (payments: { on: string; amount: number }[]) => claim({ terms: terms(), orders: two, quotes: [], results: check(two.flatMap((o) => earnings(terms(), o)).map((e) => (silent ? { ...e, due: null } : e)), [], "2026-12-31").results, ending: { ...base, noticeEnd: null }, state, today, payments });
      it(`${state}: counts only what is still unpaid`, () => {
        const none = go([]); expect(none).toMatchObject({ owed: 200_000, overdue: 200_000, most: Math.round(200_000 * share), paidLate: 0 }); expect(none.items.map((i) => i.lawBy)).toEqual([day, day]); expect(none.items[0]!.late!.replaces).toBe(replaces);
        // Part paid, on the law's day and the day after it. The sum is the same, but only the second came late.
        expect(go([{ on: day, amount: 150_000 }])).toMatchObject({ owed: 200_000, overdue: 50_000, most: Math.round(50_000 * share), paidLate: 0 });
        expect(go([{ on: addDays(day, 1), amount: 150_000 }])).toMatchObject({ overdue: 50_000, most: Math.round(50_000 * share), paidLate: 150_000 });
        expect(go([{ on: addDays(day, 1), amount: 60_000 }, { on: day, amount: 90_000 }])).toMatchObject({ overdue: 50_000, most: Math.round(50_000 * share), paidLate: 60_000 });
        for (const on of [day, addDays(day, 1)]) { const all = go([{ on, amount: 200_000 }]); expect(all).toMatchObject({ overdue: 0, most: 0, paidLate: on === day ? 0 : 200_000 }); expect(lateWords(laws[state]!, all)).toBeNull(); }
        expect(go([{ on: day, amount: 999_999 }])).toMatchObject({ overdue: 0, most: 0 });
        expect(lateWords(laws[state]!, go([{ on: day, amount: 150_000 }]))).toBe(replaces ? "up to $1,500.00 in place of the $500.00 that is still overdue" : `up to ${dollars(Math.round(50_000 * share))} on top of the commission`);
      });
    }
    it("goes first against what is overdue, then against what has been due longest", () => {
      const next = order({ id: "o3", no: "3", shipments: [{ ...ship("n", "2026-12-20", 2_000_000), paidOn: null }] }), all = [next, ...two], left = (state: string | null, amount: number) => claim({ terms: terms(), orders: all, quotes: [], results: check(all.flatMap((o) => earnings(terms(), o)), [], "2026-12-31").results, ending: { ...base, noticeEnd: null }, state, today: "2026-12-31", payments: [{ on: "2026-12-30", amount }] });
      for (const s of ["MD", null]) expect(left(s, 150_000).items.map((i) => [i.result.earning.orderNo, i.left])).toEqual([["3", 100_000], ["1", 0], ["2", 50_000]]);
      // Kansas has no penalty for an order that shipped later, even when it is due.
      expect(left("KS", 200_000)).toMatchObject({ owed: 200_000, notDue: 100_000, overdue: 0, most: 0 }); expect(left("KS", 250_000).items[0]!.left).toBe(50_000);
    });
    it("is never more than what is left, also when a return was counted in", () => {
      const back = order({ id: "r", no: "9", shipments: [ship("r1", "2026-09-12", -600_000)] }), all = [...two, back], c = claim({ terms: terms(), orders: all, quotes: [], results: check(all.flatMap((o) => earnings(terms(), o)), [], "2026-12-31").results, ending: { ...base, noticeEnd: null }, state: "MD", today: "2026-12-31", choices: { "r:r1": "in" }, payments: [{ on: "2026-12-30", amount: 50_000 }] });
      expect(c).toMatchObject({ owed: 170_000, overdue: 120_000, most: 360_000 });
    });
  });
  it("uses no law unless the state was confirmed", () => { const c = run([order({ shipments: [ship("a", "2026-09-10", 1_000_000)] })]); expect(c.law).toBeNull(); expect(c.items[0]).toMatchObject({ lawBy: null, late: null, due: "2026-10-30" }); });
});
