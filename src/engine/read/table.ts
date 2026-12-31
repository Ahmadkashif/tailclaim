import { cents } from '../money.ts'
import { isDay, monthEnd } from '../dates.ts'
import type { Grid, Word } from './types.ts'

const NUMBER = /^[($-]*\$?[\d,]*\.?\d+\)?%?-?$/

const TOTAL = /\b(sub-?\s?totals?|totals?|balance|carried|brought)\b/i

/** Words on pages become rows and columns. A column is a strip of the page that the figures leave empty on both sides. */
export function gridOf(words: Word[]): Grid {
  const lines: Word[][] = []
  for (const w of [...words].sort((a, b) => a.page - b.page || (a.y0 + a.y1) - (b.y0 + b.y1))) {
    const last = lines.at(-1), mid = (w.y0 + w.y1) / 2, first = last?.[0]
    if (first && first.page === w.page && Math.abs((first.y0 + first.y1) / 2 - mid) < Math.max(first.y1 - first.y0, w.y1 - w.y0) * 0.5) last!.push(w)
    else lines.push([w])
  }
  for (const l of lines) l.sort((a, b) => a.x0 - b.x0)
  // Only rows that look like sales say where the columns are. Titles and notes run across them.
  const full = lines.filter((l) => l.filter((w) => NUMBER.test(w.text)).length >= 2 && !TOTAL.test(l.map((w) => w.text).join(' '))), h = middle(full.flat().map((w) => w.y1 - w.y0)) || 10
  const cols = strips(full, h)
  if (!cols.length) return { rows: lines.map((l) => [l.map((w) => w.text).join(' ')]), places: lines.map(place) }
  const near = (w: Word) => { let best = 0, d = Infinity; cols.forEach(([a, b], i) => { const over = Math.min(b, w.x1) - Math.max(a, w.x0), far = over > 0 ? -over : -over; if (far < d) { d = far; best = i } }); return best }
  return { rows: lines.map((l) => { const row = cols.map(() => ''); for (const w of l) { const i = near(w); row[i] = row[i] ? `${row[i]} ${w.text}` : w.text } return row }), places: lines.map(place) }
}
/** The strips of the page where rows have words. A few rows may cross a gap, as a long name does. */
function strips(rows: Word[][], h: number): [number, number][] {
  const left = Math.min(...rows.flat().map((w) => w.x0)), unit = h / 10, wide = rows.length ? Math.ceil((Math.max(...rows.flat().map((w) => w.x1)) - left) / unit) + 1 : 0, count = new Uint16Array(wide)
  for (const r of rows) { const mine = new Set<number>(); for (const w of r) for (let i = Math.floor((w.x0 - left) / unit); i <= (w.x1 - left) / unit; i++) mine.add(i); for (const i of mine) count[i]!++ }
  const out: [number, number][] = [], crossed = Math.floor(rows.length * 0.08)
  let from = -1, gap = 0
  for (let i = 0; i <= wide; i++) {
    if (i < wide && count[i]! > crossed) { if (from < 0) from = i; gap = 0; continue }
    if (from >= 0 && (++gap >= 4.5 || i === wide)) { out.push([left + from * unit, left + (i - gap + 1) * unit]); from = -1; gap = 0 }
  }
  return out
}
const place = (l: Word[]) => ({ page: l[0]!.page, y0: Math.min(...l.map((w) => w.y0)), y1: Math.max(...l.map((w) => w.y1)) })
const middle = (n: number[]) => [...n].sort((a, b) => a - b)[n.length >> 1] ?? 0

export type Kind = 'statement' | 'orders' | 'quotes'
export type Field = 'order' | 'invoice' | 'customer' | 'product' | 'date' | 'sales' | 'pct' | 'commission' | 'placed' | 'amount' | 'shipDate' | 'shipAmount' | 'paidOn' | 'split' | 'quote'
export const FIELDS: Record<Kind, { field: Field; label: string; need?: boolean }[]> = {
  statement: [{ field: 'customer', label: 'Customer' }, { field: 'order', label: 'Order or PO number' }, { field: 'invoice', label: 'Invoice number' }, { field: 'date', label: 'Invoice date' }, { field: 'sales', label: 'Sales amount' }, { field: 'pct', label: 'Rate' }, { field: 'commission', label: 'Commission', need: true }],
  orders: [{ field: 'order', label: 'Order or PO number', need: true }, { field: 'customer', label: 'Customer', need: true }, { field: 'product', label: 'Product or line' }, { field: 'placed', label: 'Order date' }, { field: 'amount', label: 'Order amount' }, { field: 'invoice', label: 'Invoice number' }, { field: 'shipDate', label: 'Ship or invoice date' }, { field: 'shipAmount', label: 'Invoiced amount' }, { field: 'paidOn', label: 'Day the customer paid' }, { field: 'split', label: 'Your part, %' }, { field: 'quote', label: 'Quote number' }],
  quotes: [{ field: 'quote', label: 'Quote number', need: true }, { field: 'customer', label: 'Customer', need: true }, { field: 'product', label: 'Product or line' }, { field: 'date', label: 'Quote date', need: true }, { field: 'amount', label: 'Quote amount', need: true }],
}

// The first pattern that fits a heading wins, so the narrow ones come first.
const HEAD: Record<Kind, [Field, RegExp][]> = {
  statement: [
    ['pct', /%|\bpct\b|percent|\brate\b/i], ['commission', /comm|\bearned\b|\bpaid\b|amount due|\bpayable\b/i],
    ['date', /date/i], ['invoice', /\binv|\bref|\bdoc/i], ['order', /\b(p\.?\s?o|s\.?\s?o|order)\b|sales ord|purchase/i], ['customer', /customer|sold to|ship to|account|\bname\b|distributor|bill to/i],
    ['sales', /sales|\bnet\b|amount|extended|value|basis|shipped/i],
  ],
  orders: [
    ['quote', /quote/i], ['paidOn', /paid|received/i], ['split', /split|share|your part/i], ['shipDate', /(ship|inv)\w*\.?\s*(date|dt)|date (shipped|invoiced)|^shipped( on)?$/i],
    ['placed', /order date|date|placed|booked|entered/i], ['shipAmount', /(ship|inv)\w*\s*(amount|amt|value|total|\$)|invoiced/i], ['invoice', /\binv/i],
    ['order', /\b(p\.?\s?o|s\.?\s?o)\b|order\s*(no|num|#|id)|^order$|purchase/i], ['customer', /customer|sold to|account|bill to|ship to|\bname\b/i], ['product', /product|line|item|description|family/i], ['amount', /amount|total|value|net|\$|sales/i],
  ],
  quotes: [['date', /date|given|sent/i], ['amount', /amount|total|value|net|\$/i], ['quote', /quote|number|\bno\b|#/i], ['customer', /customer|sold to|account|\bname\b/i], ['product', /product|line|item|description|family/i]],
}
export type Columns = Partial<Record<Field, number>>
export type Guess = { head: number; columns: Columns; sure: boolean }

const col = (g: Grid, i: number, from: number) => g.rows.slice(from).map((r) => r[i] ?? '')
export const pctOf = (s: string): number | null => { const t = s.replace(/[%\s]/g, ''); return /^\d{1,3}(\.\d{1,4})?$/.test(t) && +t <= 100 ? +t : null }

/** Which column is which. Headings are a first idea. For a statement, the sums decide: sales times rate is commission. */
export function guess(g: Grid, kind: Kind, sums = true): Guess {
  const hits = (row: string[]) => { const seen = new Set<Field>(); for (const c of row) if (c.trim() && c.length < 40 && cents(c) === null) { const f = HEAD[kind].find(([, re]) => re.test(c)); if (f) seen.add(f[0]) } return seen.size }
  let head = -1, best = 1
  g.rows.slice(0, 60).forEach((r, i) => { const n = hits(r); if (n > best) { best = n; head = i } })
  const columns: Columns = {}
  let names: string[] = []
  const byName = () => { for (const [f, re] of HEAD[kind]) { if (columns[f] !== undefined) continue; const i = names.findIndex((n, k) => n && !Object.values(columns).includes(k) && re.test(n)); if (i >= 0) columns[f] = i } }
  if (head >= 0) {
    // A heading can stand on two rows. The row above or below is part of it when it names at least half of the columns.
    const part = (i: number) => { const r = g.rows[i]; return r && r.every((c) => cents(c) === null && c.length < 24) && r.filter((c) => c.trim()).length * 2 >= Math.max(3, g.rows[head]!.filter((c) => c.trim()).length) ? r : null }
    const above = part(head - 1), below = above ? null : part(head + 1)
    names = g.rows[head]!.map((c, i) => `${above?.[i] ?? ''} ${c} ${below?.[i] ?? ''}`.trim())
    byName()
    if (below) head++
  }
  let sure = head >= 0 && FIELDS[kind].every((f) => !f.need || columns[f.field] !== undefined)
  if (kind === 'statement' && sums) {
    const t = triple(g, head + 1)
    if (t) {
      for (const f of ['sales', 'pct', 'commission'] as const) for (const [k, v] of Object.entries(columns)) if (v === t[f]) delete columns[k as Field]
      Object.assign(columns, t); byName(); sure = true
    } else sure = false
  }
  // A column full of days is the date, and a column full of words is the customer, whatever stands above them.
  const free = (i: number) => !Object.values(columns).includes(i), width = Math.max(0, ...g.rows.map((r) => r.length)), most = (i: number, is: (s: string) => boolean) => { const v = col(g, i, head + 1).filter((x) => x.trim()); return v.length > 1 && v.filter(is).length >= v.length * 0.6 }
  if (kind === 'statement') for (let i = 0; i < width; i++) {
    if (columns.date === undefined && free(i) && most(i, (x) => dayOf(x) !== null)) columns.date = i
    else if (columns.customer === undefined && free(i) && most(i, (x) => /[a-z]{3}/i.test(x) && !/\d{3}/.test(x) && dayOf(x) === null)) columns.customer = i
  }
  // Numbers that never repeat, under a heading we don't know, are most likely the invoice.
  if (kind === 'statement' && columns.invoice === undefined) for (let i = 0; i < width; i++) { const v = col(g, i, head + 1).filter((x) => /\d{3}/.test(x)); if (free(i) && most(i, (x) => /^[a-z#-]{0,6}\d{3,}$/i.test(x)) && new Set(v).size === v.length) { columns.invoice = i; break } }
  return { head, columns, sure }
}

function triple(g: Grid, from: number): { sales: number; pct: number; commission: number } | null {
  const width = Math.max(0, ...g.rows.map((r) => r.length)), money = Array.from({ length: width }, (_, i) => col(g, i, from).map(cents)), pct = Array.from({ length: width }, (_, i) => col(g, i, from).map(pctOf))
  let best: { sales: number; pct: number; commission: number } | null = null, most = 1
  for (let p = 0; p < width; p++) {
    if (pct[p]!.filter((x) => x).length < 2) continue
    for (let s = 0; s < width; s++) for (let c = 0; c < width; c++) {
      if (s === p || c === p || c === s) continue
      let good = 0, all = 0, parts = 0
      for (let r = 0; r < pct[p]!.length; r++) { const a = money[s]![r], b = pct[p]![r], d = money[c]![r]; if (a == null || b == null || d == null || !a || !b) continue; all++; if (Math.abs((a * b) / 100 - d) <= 1.01) good++; else if (b < 1 && Math.abs(a * b - d) <= 1.01) parts++ }
      good = Math.max(good, parts)
      // Some lines may be paid wrong, which is what the owner is looking for. Most must fit.
      if (good > most && good >= all * 0.5) { most = good; best = { sales: s, pct: p, commission: c } }
    }
  }
  return best
}

const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
/** American order: month, day, year. Null for anything that is not a full day. */
export function dayOf(s: string): string | null {
  const t = s.trim().toLowerCase().replace(/,/g, ' ').replace(/\s+/g, ' ')
  let m: RegExpExecArray | null, y = 0, mo = 0, d = 0
  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[t ].*)?$/.exec(t))) [y, mo, d] = [+m[1]!, +m[2]!, +m[3]!]
  else if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/.exec(t))) [mo, d, y] = [+m[1]!, +m[2]!, +m[3]!]
  else if ((m = /^(\d{1,2})[ -]([a-z]{3})[a-z]*\.?[ -](\d{4}|\d{2})$/.exec(t))) [d, mo, y] = [+m[1]!, MONTHS.indexOf(m[2]!) + 1, +m[3]!]
  else if ((m = /^([a-z]{3})[a-z]*\.? (\d{1,2}) (\d{4}|\d{2})$/.exec(t))) [mo, d, y] = [MONTHS.indexOf(m[1]!) + 1, +m[2]!, +m[3]!]
  else return null
  const out = `${y < 100 ? 2000 + y : y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  return isDay(out) ? out : null
}

export type Row = { at: number; cells: Partial<Record<Field, string>>; wrong: string[] }
export type Reading = { rows: Row[]; /** The total the page prints, when it prints one. */ total: number | null; sum: number }

/** Spreadsheets often give 5% as 0.05. The sums tell: true when sales times the figure itself is the commission on more rows. */
function inParts(g: Grid, { head, columns: c }: Pick<Guess, 'head' | 'columns'>): boolean {
  if (c.sales === undefined || c.pct === undefined || c.commission === undefined) return false
  let parts = 0, hundredths = 0
  for (const r of g.rows.slice(head + 1)) {
    const a = cents(r[c.sales] ?? ''), b = /%/.test(r[c.pct] ?? '') ? null : pctOf(r[c.pct] ?? ''), d = cents(r[c.commission] ?? '')
    if (!a || !b || d === null) continue
    if (b < 1 && Math.abs(a * b - d) <= 1.01) parts++
    else if (Math.abs((a * b) / 100 - d) <= 1.01) hundredths++
  }
  return parts > hundredths
}

/** Take the rows out with the columns as given. Rows with no figure are headings, notes or a customer's name above its sales. */
export function take(g: Grid, kind: Kind, from: Pick<Guess, 'head' | 'columns'>): Reading {
  const rows: Row[] = [], c = from.columns, main: Field = kind === 'statement' ? 'commission' : 'amount', heads = g.rows[from.head]?.join('|'), parts = kind === 'statement' && inParts(g, from)
  let total: number | null = null, group = '', sum = 0
  g.rows.forEach((r, at) => {
    if (at <= from.head || r.join('|') === heads) return
    const text = r.filter((x) => x.trim()).join(' ').trim(), cell = (f: Field) => (c[f] === undefined ? '' : (r[c[f]!] ?? '').trim())
    if (!text) return
    const value = cents(cell(main)), key = kind === 'quotes' ? cell('quote') : cell('order')
    if (TOTAL.test(text) && !(kind !== 'statement' && key && !TOTAL.test(key))) { if (value !== null && !/sub/i.test(text)) total = value; return }
    if (kind === 'statement' ? value === null : !key || (value === null && cents(cell('shipAmount')) === null)) {
      // "ACME SUPPLY" alone on a row stands above its own sales.
      if (kind === 'statement' && c.customer === undefined && r.filter((x) => cents(x) !== null).length === 0 && text.length < 60 && !/page|statement|period|date|continued/i.test(text)) group = text
      return
    }
    // A last row that holds the sum of the rows above it is the total, whatever it is called.
    if (kind === 'statement' && rows.length > 1 && value === sum && !/\d/.test(cell('order') + cell('invoice'))) { total = value; return }
    const cells: Row['cells'] = {}, wrong: string[] = []
    for (const { field } of FIELDS[kind]) if (c[field] !== undefined) cells[field] = cell(field)
    if (parts && cells.pct && !cells.pct.includes('%') && (pctOf(cells.pct) ?? 1) < 1) cells.pct = String(+(+cells.pct * 100).toPrecision(8))
    if (kind === 'statement' && !cells.customer && group) cells.customer = group
    for (const { field, label } of FIELDS[kind]) {
      const v = cells[field]
      if (!v) continue
      if (/^(date|placed|shipDate|paidOn)$/.test(field) && !dayOf(v)) wrong.push(`${label}: "${v}" is not a full date.`)
      if (/^(sales|amount|shipAmount|commission)$/.test(field) && cents(v) === null) wrong.push(`${label}: "${v}" is not an amount.`)
      if (/^(pct|split)$/.test(field) && pctOf(v) === null) wrong.push(`${label}: "${v}" is not a percentage.`)
    }
    if (kind === 'statement') {
      const s = cents(cells.sales ?? ''), p = pctOf(cells.pct ?? '')
      if (s !== null && p !== null && Math.abs((s * p) / 100 - value!) > 1.01) wrong.push('Sales times rate is not the commission on this row.')
      sum += value!
    }
    rows.push({ at, cells, wrong })
  })
  return { rows, total, sum }
}

/** The last day a statement covers, when the lines above the table say so: "Period ending 06/30/2026", "Commission Detail for May 2026". */
export function throughOf(g: Grid, head: number): string | null {
  const top = g.rows.slice(0, Math.max(head, 0) + 1).slice(0, 12).map((r) => r.filter(Boolean).join(' ')).join('\n')
  const near = /(?:ending|ended|through|thru|as of|to)\s*:?\s*([\d/.-]{6,10}|[a-z]{3,9}\.? \d{1,2},? \d{4})/i.exec(top)
  const day = near && dayOf(near[1]!)
  if (day) return day
  const m = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,? (\d{4})\b/i.exec(top)
  return m ? monthEnd(`${m[2]}-${String(MONTHS.indexOf(m[1]!.toLowerCase()) + 1).padStart(2, '0')}-01`) : null
}
