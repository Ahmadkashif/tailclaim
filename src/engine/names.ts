export const plain = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();

const TAILS = new Set(["inc", "incorporated", "llc", "llp", "lp", "ltd", "limited", "co", "company", "corp", "corporation", "the", "and", "of", "usa", "us"]);
/** How many letters differ, up to `most`. */
function apart(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) row = row.reduce<number[]>((now, up, j) => [...now, j === 0 ? i : Math.min(up + 1, now[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))], []);
  return row[b.length]!;
}
const slip = (a: string, b: string) => { const n = Math.min(a.length, b.length), most = n >= 9 ? 2 : n >= 5 ? 1 : 0; return most > 0 && apart(a, b, most) <= most; };
const word = (a: string, b: string) => a === b || (!/\d/.test(a + b) && ((Math.min(a.length, b.length) >= 3 && (a.startsWith(b) || b.startsWith(a))) || slip(a, b)));
/** "Supplies" and "supply" are one word. */
const one = (w: string) => (w.length > 4 && w.endsWith("ies") ? `${w.slice(0, -3)}y` : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);
/** Two names that are written differently but may mean the same. It only decides that we ask. */
export function close(a: string, b: string): boolean {
  const x = plain(a), y = plain(b);
  if (!x || !y || x === y) return false;
  const core = (s: string) => { const all = s.split(" "), left = all.filter((w) => !TAILS.has(w)); return (left.length ? left : all).map(one); }, p = core(x), q = core(y);
  const numbers = (w: string[]) => w.filter((t) => /\d/.test(t)).sort().join(" ");
  if (numbers(p) && numbers(q) && numbers(p) !== numbers(q)) return false;
  if (p.join("") === q.join("") || slip(p.join(""), q.join(""))) return true;
  const [few, many] = p.length <= q.length ? [p, q] : [q, p];
  return few.every((w) => many.some((m) => word(w, m)));
}
