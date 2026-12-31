// Made-up commission statements with known truth. No real agency, principal or customer is copied. Amounts are drawn at random.
import { PDFDocument, StandardFonts, type PDFFont, type PDFPage } from 'pdf-lib'

export type Truth = { order: string; invoice: string; customer: string; date: string; sales: number; pct: number; commission: number }
export const rng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
type R = () => number
const pick = <T,>(r: R, a: T[]) => a[Math.floor(r() * a.length)]!
const A = 'Birch,Carver,Delmar,Eastgate,Fulton,Granite,Harbor,Ironwood,Juniper,Keystone,Linden,Midland,Northfork,Oakdale,Prairie'.split(','), B = 'Supply,Industrial,Controls,Mechanical,Tool & Die,Fluid Power,Equipment Co.,Distributors Inc'.split(',')
export function truth(r: R): Truth[] {
  const customers = Array.from({ length: 2 + Math.floor(r() * 4) }, () => `${pick(r, A)} ${pick(r, B)}`), rate = pick(r, [3, 4, 5, 6, 7.5, 10]), n = 3 + Math.floor(r() * 16), month = 1 + Math.floor(r() * 12)
  return Array.from({ length: n }, () => {
    const back = r() < 0.06 ? -1 : 1, sales = back * Math.round(20_000 + r() ** 2 * 6_000_000), pct = r() < 0.2 ? pick(r, [2, 2.5, 3.75, 8]) : rate, wrong = r() < 0.08 ? 0.5 : 1
    return { order: `${pick(r, ['SO-', '', 'P'])}${10000 + Math.floor(r() * 80000)}`, invoice: `${pick(r, ['INV', '', ''])}${200000 + Math.floor(r() * 700000)}`, customer: pick(r, customers), date: `2026-${String(month).padStart(2, '0')}-${String(1 + Math.floor(r() * 28)).padStart(2, '0')}`, sales, pct, commission: Math.sign(sales) * Math.round((Math.abs(sales) * pct * wrong) / 100) }
  }).sort((a, b) => a.customer.localeCompare(b.customer))
}
type Minus = 'lead' | 'trail' | 'paren'
const comma = (c: number, minus: Minus = 'lead', sign = '') => { const s = sign + (Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: 2 }); return c >= 0 ? s : minus === 'lead' ? `-${s}` : minus === 'trail' ? `${s}-` : `(${s})` }
const MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
const date = (d: string, k: number) => { const [y, m, n] = d.split('-') as [string, string, string]; return [`${m}/${n}/${y}`, `${+m}/${+n}/${y.slice(2)}`, `${n}-${MON[+m - 1]}-${y}`, d, `${MON[+m - 1]} ${+n}, ${y}`][k]! }

type Column = { head: string[]; x: number; right?: boolean; of: (t: Truth) => string; sum?: 'sales' | 'commission' }
export type Layout = { title: string[]; size: number; step: number; columns: Column[]; minus?: Minus; sign?: string; group?: boolean; total?: string; sub?: boolean; notes?: string[]; line?: boolean; /** What this layout does not print. */ lacks?: (keyof Truth)[] }
const c = (head: string | string[], x: number, of: Column['of'], right = false): Column => ({ head: [head].flat(), x, of, right })
const m = (head: string | string[], x: number, sum: 'sales' | 'commission', minus: Minus = 'lead', sign = ''): Column => ({ head: [head].flat(), x, right: true, sum, of: (t) => comma(t[sum], minus, sign) })
export const layouts: Record<string, Layout> = {
  // Used while the reader was being written.
  plain: { title: ['Hartwell Valve Company', 'Commission Statement', 'Period ending 06/30/2026'], size: 9, step: 14, total: 'Total', columns: [c('Customer', 40, (t) => t.customer), c('Invoice', 200, (t) => t.invoice), c('Date', 265, (t) => date(t.date, 0)), c('PO Number', 330, (t) => t.order), m('Net Sales', 460, 'sales'), c('Rate', 505, (t) => `${t.pct}%`, true), m('Commission', 575, 'commission')] },
  stacked: { title: ['REP COMMISSION REPORT', 'Agency 0417'], size: 8, step: 11.5, minus: 'trail', total: 'REPORT TOTAL', columns: [c(['INVOICE', 'DATE'], 36, (t) => date(t.date, 1)), c(['INVOICE', 'NO.'], 90, (t) => t.invoice), c(['CUST', 'NAME'], 150, (t) => t.customer.toUpperCase()), c(['ORDER', 'NO.'], 320, (t) => t.order), m(['EXTENDED', 'VALUE'], 440, 'sales', 'trail'), c(['COMM', 'PCT'], 490, (t) => t.pct.toFixed(2), true), m(['COMM', 'DUE'], 570, 'commission', 'trail')] },
  grouped: { title: ['Orrin Pump Works, Inc.', 'Commissions paid to representatives'], size: 9, step: 14, minus: 'paren', sign: '$', group: true, sub: true, total: 'Grand Total', columns: [c('Inv #', 60, (t) => t.invoice), c('Inv Date', 140, (t) => date(t.date, 2)), c('S.O.', 230, (t) => t.order), m('Amount', 400, 'sales', 'paren', '$'), c('%', 450, (t) => String(t.pct), true), m('Paid', 550, 'commission', 'paren', '$')] },
  // Second group: scored once before anything it showed was fixed.
  narrow: { title: ['LAKELAND ACTUATOR', 'Rep: 88', 'Commission Detail for May 2026'], size: 7.5, step: 10, columns: [c('SO#', 30, (t) => t.order), c('Bill To', 78, (t) => t.customer), c('Ship Dt', 200, (t) => date(t.date, 1)), c('Inv No', 240, (t) => t.invoice), m('Gross', 330, 'sales'), m('Commissionable', 400, 'sales'), c('Rate', 430, (t) => t.pct.toFixed(1), true), m('Comm $', 490, 'commission')], total: 'TOTALS' },
  swapped: { title: ['Statement of Commissions Earned', 'Vendor: Tessaro Fittings'], size: 9, step: 15, minus: 'paren', columns: [m('Commission', 100, 'commission', 'paren'), c('Pct.', 140, (t) => `${t.pct.toFixed(2)}%`, true), m('Invoiced', 220, 'sales', 'paren'), c('Reference', 240, (t) => t.invoice), c('Purchase Order', 310, (t) => t.order), c('Dated', 400, (t) => date(t.date, 3)), c('Distributor', 470, (t) => t.customer)] , total: 'Total payable' },
  norate: { title: ['Alder Gauge Co.', 'Remittance advice, sales commission'], size: 9, step: 14, lacks: ['pct', 'date'], columns: [c('Account', 40, (t) => t.customer), c('Order', 220, (t) => t.order), c('Invoice', 300, (t) => t.invoice), m('Sale Value', 440, 'sales'), m('Your Commission', 560, 'commission')], total: 'Paid this month', notes: ['Questions? Call the office within 30 days.'] },
  // Third group: scored once, after the fixes the second group led to.
  codes: { title: ['Mesa Bearing & Drive', 'COMMISSION REGISTER', 'Run 07/02/26  Page 1'], size: 7, step: 9.5, columns: [c(['Cust', 'PO'], 30, (t) => t.order), c(['Our', 'Inv'], 90, (t) => t.invoice), c(['Inv', 'Dt'], 140, (t) => date(t.date, 1)), c('Sold-To', 190, (t) => t.customer.toUpperCase()), c(['Your', '%'], 350, () => '100', true), m(['Net', 'Shipped'], 420, 'sales'), c(['Comm', 'Rate'], 460, (t) => t.pct.toFixed(3), true), m(['Comm', 'Earned'], 530, 'commission')], total: 'Register total' },
  dollars: { title: ['Quarry Hill Instruments', 'June commissions'], size: 10, step: 16, sign: '$', columns: [c('When', 40, (t) => date(t.date, 4)), c('Who bought', 125, (t) => t.customer), c('Ticket', 290, (t) => t.invoice), m('Basis', 420, 'sales', 'lead', '$'), c('Rate', 465, (t) => `${t.pct}%`, true), m('Commission', 560, 'commission', 'lead', '$')], total: 'Sum', lacks: ['order'] },
  blocks: { title: ['Pell Hydraulic Corp', 'Representative earnings'], size: 8.5, step: 13, group: true, sub: true, minus: 'trail', columns: [c('Document', 60, (t) => t.invoice), c('Posted', 150, (t) => date(t.date, 0)), c('Cust. order', 230, (t) => t.order), c('Rate', 330, (t) => t.pct.toFixed(2), true), m('Earned', 420, 'commission', 'trail'), m('On sales of', 540, 'sales', 'trail')], total: 'All customers' },
}
export async function pdf(t: Truth[], l: Layout): Promise<Uint8Array> {
  const doc = await PDFDocument.create({ updateMetadata: false }), f = await doc.embedFont(StandardFonts.Helvetica), b = await doc.embedFont(StandardFonts.HelveticaBold)
  let page!: PDFPage, y = 0
  const put = (s: string, x: number, right: boolean | undefined, font: PDFFont = f) => page.drawText(s, { x: right ? x - font.widthOfTextAtSize(s, l.size) : x, y, size: l.size, font })
  const top = () => {
    page = doc.addPage([612, 792]); y = 750
    for (const s of l.title) { put(s, 40, false, b); y -= l.step }
    y -= l.step
    const deep = Math.max(...l.columns.map((k) => k.head.length))
    for (let i = 0; i < deep; i++) { for (const k of l.columns) { const h = k.head[i - (deep - k.head.length)]; if (h) put(h, k.x, k.right, b) } y -= l.step }
  }
  const next = () => { y -= l.step; if (y < 70) top() }
  const totals = (name: string, rows: Truth[]) => { put(name, l.columns[0]!.x, false, b); for (const k of l.columns) if (k.sum) put(comma(rows.reduce((n, x) => n + x[k.sum!], 0), l.minus, l.sign), k.x, true, b); next() }
  top()
  let last = ''
  for (const [i, x] of t.entries()) {
    if (l.group && x.customer !== last) { put(x.customer, 40, false, b); next(); last = x.customer }
    for (const k of l.columns) put(k.of(x), k.x, k.right)
    next()
    if (l.sub && t[i + 1]?.customer !== x.customer) totals('Subtotal', t.filter((q) => q.customer === x.customer))
  }
  if (l.total) totals(l.total, t)
  for (const n of l.notes ?? []) { put(n, 40, false); next() }
  return doc.save()
}
