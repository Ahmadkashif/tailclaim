import { addDays, addWorkingDays, daysWithoutSundays, daysBetween, later } from "./dates.ts";
import type { Earning } from "./commission.ts";

/** What we need to know about one unpaid commission to say when the state wants it paid. */
export type Owed = { earning: Pick<Earning, "earned" | "due" | "shipped" | "paidOn">; unpaid: number };
export type Ending = { end: string; /** Who ended it. */ by: "principal" | "agency"; /** Days between the notice and the end. */ noticeDays: number | null; /** The agency handled the principal's money or goods. */ handledMoney: boolean };
/** `most` is the largest sum the law names, never a promise. `replaces`: the sum already holds the commission itself. */
export type Late = { most: number; replaces: boolean; words: string };
export type Law = {
  code: string; name: string; law: string; opened: string;
  links: { label: string; url: string }[];
  /** Each must be true before the law is used. */
  fits: string[];
  says: string[];
  payBy(o: Owed, e: Ending): string | null;
  /** What the law allows if it is not paid, as of a day. Null when it allows nothing yet or nothing at all. */
  late(o: Owed, e: Ending, today: string): Late | null;
  /** What the text says about money that came after the law's day. Where it does not settle it, we show the lower figure and say so. */
  paidLate: string;
  /** Said beside the claim and in the notes for the lawyer. */
  mind: string[];
  /** Days of written notice before going to court. */
  noticeBeforeCourt?: number;
};

const COMMISSION = "You are paid at least partly by commission.", OWN = "You are not the principal's employee, and you do not buy the goods to resell them.";
const times3 = (o: Owed, replaces: boolean, words: string): Late => ({ most: o.unpaid * 3, replaces, words });
const passed = (by: string | null, today: string) => by !== null && today > by;

const arizona: Law = {
  code: "AZ", name: "Arizona", law: "A.R.S. 44-1798 to 44-1798.04", opened: "2026-12-31",
  links: [{ label: "A.R.S. 44-1798.02", url: "https://www.azleg.gov/ars/44/01798-02.htm" }, { label: "A.R.S. 44-1798, who it covers", url: "https://www.azleg.gov/ars/44/01798.htm" }],
  fits: ["You asked for orders for this principal's products or services in Arizona.", COMMISSION, OWN],
  says: ["Commission due by the end of the line must be paid within 30 days after it.", "Commission that becomes due later must be paid within 14 days after it becomes due.", "A principal who does not pay is liable for three times the unpaid commission. The side that wins gets costs and reasonable attorney fees."],
  payBy: (o, e) => { const due = o.earning.due ?? o.earning.earned; return due === null ? null : due <= e.end ? addDays(e.end, 30) : addDays(due, 14); },
  late(o, e, today) { return passed(this.payBy(o, e), today) ? times3(o, true, "Three times the unpaid commission") : null; },
  paidLate: "The law speaks of three times the unpaid commission owed. It does not say whether commission paid late still counts, so we show the lower figure, on what is unpaid today. Ask a lawyer about the rest.",
  mind: ["Taking a part payment does not give up the rest, unless you sign a final settlement.", "If you lose, you may have to pay the principal's attorney."],
};

const kansas: Law = {
  code: "KS", name: "Kansas", law: "K.S.A. 44-341 to 44-347", opened: "2026-12-31",
  links: [{ label: "K.S.A. 44-342", url: "https://ksrevisor.gov/statutes/chapters/ch44/044_003_0042.html" }, { label: "K.S.A. 44-341, who it covers", url: "https://ksrevisor.gov/statutes/chapters/ch44/044_003_0041.html" }, { label: "K.S.A. 44-347, later orders", url: "https://ksrevisor.gov/statutes/chapters/ch44/044_003_0047.html" }],
  fits: ["You took wholesale orders in Kansas for goods shipped into Kansas, or services done there.", COMMISSION, OWN],
  says: ["Commission on goods delivered, accepted and paid for by the last day must be paid within 30 days after it. A principal has 10 more days if you handled its money or property.", "A principal who knowingly does not pay owes 1% more for each day except Sundays and legal holidays, up to the same amount again.", "You can still collect commission on orders placed before the last day and delivered later, but the penalty does not apply to them."],
  payBy: (o, e) => (o.earning.shipped && o.earning.shipped <= e.end && o.earning.paidOn && o.earning.paidOn <= e.end ? addDays(e.end, e.handledMoney ? 40 : 30) : null),
  late(o, e, today) {
    const by = this.payBy(o, e);
    if (!passed(by, today)) return null;
    const days = Math.min(100, daysWithoutSundays(by!, today));
    return days ? { most: Math.round((o.unpaid * days) / 100), replaces: false, words: `1% a day for ${days} ${days === 1 ? "day" : "days"}, if the principal knew` } : null;
  },
  paidLate: "The law counts 1% of the unpaid commission for each day it stays unpaid. It does not say what happens to the days before a part payment, so we show the lower figure, on what is unpaid today. Ask a lawyer about the rest.",
  mind: ["The penalty needs proof that the principal knew.", "If the amount is disputed, the principal must still pay the part it agrees on within the 30 days."],
};

const maryland: Law = {
  code: "MD", name: "Maryland", law: "Labor and Employment 3-601 to 3-607", opened: "2026-12-31",
  links: [{ label: "Section 3-604", url: "https://mgaleg.maryland.gov/mgawebsite/Laws/StatuteText?article=gle&section=3-604" }, { label: "Section 3-605", url: "https://mgaleg.maryland.gov/mgawebsite/Laws/StatuteText?article=gle&section=3-605" }, { label: "Section 3-601, who it covers", url: "https://mgaleg.maryland.gov/mgawebsite/Laws/StatuteText?article=gle&section=3-601" }],
  fits: ["You asked for wholesale orders in Maryland, not orders from the final buyer.", "The principal makes, imports, produces or distributes the product.", COMMISSION, OWN],
  says: ["Commission due under a contract that ended must be paid within 45 days after the day it would have been due had the contract gone on.", "If it is not, you can sue for up to three times the commission owed. A court that finds for you must add reasonable attorney fees and costs."],
  payBy: (o) => { const due = o.earning.due ?? o.earning.earned; return due ? addDays(due, 45) : null; },
  late(o, e, today) { return passed(this.payBy(o, e), today) ? times3(o, true, "Up to three times the commission owed") : null; },
  paidLate: "The law speaks of three times the commission the principal owes. It does not say whether commission paid late still counts, so we show the lower figure, on what is unpaid today. Ask a lawyer about the rest.",
  mind: ["The written notice must come at least 10 days before the court case."], noticeBeforeCourt: 10,
};

const minnesota: Law = {
  code: "MN", name: "Minnesota", law: "Minn. Stat. 325E.37 and 181.145", opened: "2026-12-31",
  links: [{ label: "Minn. Stat. 325E.37", url: "https://www.revisor.mn.gov/statutes/cite/325E.37" }, { label: "Minn. Stat. 181.145", url: "https://www.revisor.mn.gov/statutes/cite/181.145" }],
  fits: ["You asked for wholesale orders for goods under the principal's name or brand, with a link to Minnesota.", COMMISSION, OWN, "You did not sell the goods at retail or hold them on consignment."],
  says: ["You are paid for every sale made before the end, or before the notice period runs out if that is later, whether or not the goods have shipped.", "Payment follows the agreement. If it does not name a day, commission on goods delivered and accepted by your last day is due within three working days once you ask for it.", "If that is late, the penalty is one fifteenth of the unpaid amount a day, for up to 15 days."],
  payBy: (o, e) => {
    if (o.earning.due) return o.earning.due;
    if (!o.earning.shipped || o.earning.shipped > e.end) return null;
    return addWorkingDays(e.end, e.handledMoney ? 10 : e.by === "agency" && (e.noticeDays ?? 0) < 5 ? 6 : 3);
  },
  late(o, e, today) {
    const by = this.payBy(o, e);
    if (o.earning.due || !passed(by, today)) return null;
    const days = Math.min(15, daysBetween(by!, today));
    return { most: Math.round((o.unpaid * days) / 15), replaces: false, words: `One fifteenth a day for ${days} ${days === 1 ? "day" : "days"}, counted from the day you asked for it` };
  },
  paidLate: "The law counts the penalty on what is still unpaid when the penalty is set. Commission that has been paid, even late, is not in the figure.",
  mind: ["The law also asks for a good reason and 90 days' written notice before a line is ended. Ask your lawyer whether that was done.", "The three days and the penalty depend on asking for the money. Keep proof of when you asked."],
};

const southCarolina: Law = {
  code: "SC", name: "South Carolina", law: "S.C. Code 39-65-10 to 39-65-80", opened: "2026-12-31",
  links: [{ label: "S.C. Code title 39, chapter 65", url: "https://www.scstatehouse.gov/code/t39c065.php" }],
  fits: ["You asked for wholesale orders for a physical product, not orders from the final buyer.", "The principal makes, imports, produces or distributes the product.", COMMISSION, OWN],
  says: ["When the contract ends for any reason, the principal must pay all commission that has come due or will come due under it, as the contract says.", "If it does not, it owes that amount, attorney fees and court costs, and punitive damages of up to three times the commission due."],
  payBy: (o) => o.earning.due,
  late(o, e, today) { return passed(this.payBy(o, e), today) ? times3(o, false, "Punitive damages of up to three times the commission due") : null; },
  paidLate: "The law speaks of three times the commission due. It does not say whether commission paid late still counts, so we show the lower figure, on what is unpaid today. Ask a lawyer about the rest.",
  mind: ["If a court finds a claim frivolous, the agency pays the principal's attorney fees and costs."],
};

export const laws: Record<string, Law> = Object.fromEntries([arizona, kansas, maryland, minnesota, southCarolina].map((l) => [l.code, l]));
/** Minnesota counts sales up to the end of the notice period when that is later. */
export const salesUntil = (code: string | null, end: string, noticeEnd: string | null) => (code === "MN" && noticeEnd ? later(end, noticeEnd) : end);
