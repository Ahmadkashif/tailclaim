/** Money is whole cents. Percentages are kept as text or numbers with up to four decimals, and never multiplied as floats. */
const SCALE = 10_000; // four decimals of a percent

/** The percent as whole ten-thousandths, or an error for something that is not a percent. */
export function units(pct: number): number {
  const n = Math.round(pct * SCALE);
  if (!Number.isFinite(pct) || pct < 0 || pct > 100 || Math.abs(n - pct * SCALE) > 1e-4) throw new RangeError(`${pct} is not a percentage from 0 to 100 with up to four decimals`);
  return n;
}

/** a * b / c on whole numbers, to the nearest whole, halves away from zero. */
export function share(a: number, b: number, c: number): number {
  const top = BigInt(a) * BigInt(b), low = BigInt(c), minus = top < 0n, t = minus ? -top : top, r = (t * 2n + low) / (low * 2n);
  return Number(minus ? -r : r);
}

/** pct percent of an amount in cents, times the agency's share in percent. Rounded once, at the end. */
export const percentOf = (cents: number, pct: number, split = 100) => share(cents, units(pct) * units(split), 100 * SCALE * 100 * SCALE);

/** "$1,234.50", "(12.00)", "1234.5-" to cents. Null when it is not an amount. */
export function cents(text: string): number | null {
  const s = text.trim().replace(/\u2212/g, "-"), minus = /^\(.*\)$/.test(s) || /^-|-$|^\$\s*-/.test(s) || /\bCR$/i.test(s);
  const t = s.replace(/^\(|\)$|\bCR$|[$\s-]|USD/gi, "");
  if (!/^(\d+|\d{1,3}(,\d{3})+)?(\.\d{1,4})?$/.test(t) || !/\d/.test(t)) return null;
  const [whole, part = ""] = t.replace(/,/g, "").split("."), n = share(Number((whole || "0") + part.padEnd(4, "0")), 1, 100);
  return Number.isSafeInteger(n) ? (minus && n ? -n : n) : null;
}

export const dollars = (c: number) => `${c < 0 ? "-" : ""}$${(Math.floor(Math.abs(c) / 100)).toLocaleString("en-US")}.${String(Math.abs(c) % 100).padStart(2, "0")}`;
