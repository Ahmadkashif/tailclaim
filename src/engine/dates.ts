/** Days are "2026-10-03". All sums are in UTC, so no clock change can move a day. */
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
const day = (t: number) => new Date(t).toISOString().slice(0, 10);
export const isDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(ms(d)) && day(ms(d)) === d;
export const addDays = (d: string, n: number) => day(ms(d) + n * 86_400_000);
export const daysBetween = (a: string, b: string) => Math.round((ms(b) - ms(a)) / 86_400_000);
export const monthEnd = (d: string) => day(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 0));
export const weekday = (d: string) => new Date(ms(d)).getUTCDay();
export const later = (a: string, b: string) => (a > b ? a : b);

const nth = (y: number, m: number, w: number, n: number) => { const first = weekday(day(Date.UTC(y, m - 1, 1))); return day(Date.UTC(y, m - 1, 1 + ((w - first + 7) % 7) + (n - 1) * 7)); };
/** The federal holidays of a year, on the day they are kept. */
export function holidays(y: number): Set<string> {
  const kept = (d: string) => (weekday(d) === 6 ? addDays(d, -1) : weekday(d) === 0 ? addDays(d, 1) : d);
  const lastMonday = (() => { let d = `${y}-05-31`; while (weekday(d) !== 1) d = addDays(d, -1); return d; })();
  const out = [`${y}-01-01`, `${y}-06-19`, `${y}-07-04`, `${y}-11-11`, `${y}-12-25`].map(kept);
  return new Set([...out, nth(y, 1, 1, 3), nth(y, 2, 1, 3), lastMonday, nth(y, 9, 1, 1), nth(y, 10, 1, 2), nth(y, 11, 4, 4), kept(`${y + 1}-01-01`)]);
}
export const isHoliday = (d: string) => holidays(+d.slice(0, 4)).has(d);
export function addWorkingDays(d: string, n: number): string {
  let at = d;
  while (n > 0) { at = addDays(at, 1); if (weekday(at) % 6 && !isHoliday(at)) n--; }
  return at;
}
/** Days after `from` up to and including `to`, leaving out Sundays and holidays. */
export function daysWithoutSundays(from: string, to: string): number {
  let n = 0;
  for (let at = addDays(from, 1); at <= to; at = addDays(at, 1)) if (weekday(at) !== 0 && !isHoliday(at)) n++;
  return n;
}
