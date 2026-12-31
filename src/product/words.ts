import { dollars } from "../engine/money.ts";

export const usd = dollars;
/** "$1,234" when there are no cents to show. */
export const short = (c: number) => dollars(c).replace(/\.00$/, "");
export const nice = (d: string | null | undefined) => (d ? new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" }) : "");
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
export const pct = (n: number) => `${Math.round(n * 10_000) / 10_000}%`;
