import { strFromU8, unzipSync } from 'fflate'
import type { Word } from './types.ts'
import { csvLine } from './csv.ts'
import { CannotRead } from './pdf.ts'

const MAX_ROWS = 3000, MAX_COLS = 60, CELL = 160, LINE = 14, MAX_OPEN = 40e6

/** A table becomes words on a page: each column is a band, so headings stand over their numbers. */
export function gridWords(rows: string[][]): { words: Word[]; width: number; height: number } {
  const words: Word[] = []
  rows.slice(0, MAX_ROWS).forEach((cells, r) => cells.slice(0, MAX_COLS).forEach((cell, c) => {
    const parts = cell.trim().split(/\s+/).filter(Boolean).slice(0, 24)
    // Letters are narrowed when a cell holds a lot, so that it never runs into the next column.
    const long = parts.reduce((n, p) => n + p.length + 1, 0), w = Math.min(6, (CELL - 20) / Math.max(1, long))
    let x = c * CELL
    for (const text of parts) { words.push({ text, x0: x, x1: x + text.length * w, y0: r * LINE, y1: r * LINE + 10, page: 1 }); x += (text.length + 1) * w }
  }))
  return { words, width: Math.max(1, ...rows.map((r) => Math.min(r.length, MAX_COLS))) * CELL, height: Math.min(rows.length, MAX_ROWS) * LINE }
}

export function csvRows(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, ''), first = clean.split(/\r?\n/, 12).join('\n')
  const tabs = (first.match(/\t/g) ?? []).length, semis = (first.match(/;/g) ?? []).length, commas = (first.match(/,/g) ?? []).length
  const lines = clean.split(/\r?\n/)
  if (tabs > commas) return lines.map((l) => l.split('\t'))
  if (semis > commas) return lines.map((l) => l.split(';'))
  return lines.map(csvLine)
}

const plain = (s: string) => s.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(+n, 0x10ffff))).replace(/&amp;/g, '&')
const texts = (xml: string) => [...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => plain(m[1]!)).join('')

/** The first sheet of an Excel file that holds rows. Only values are read: no formula or macro is run. */
export function xlsxRows(bytes: Uint8Array): string[][] {
  let size = 0, files: Record<string, Uint8Array>
  try {
    files = unzipSync(bytes, { filter: (f) => {
      if (!/^xl\/(worksheets\/[^/]+\.xml|sharedStrings\.xml|styles\.xml)$/.test(f.name)) return false
      size += f.originalSize
      if (size > MAX_OPEN) throw new CannotRead('This spreadsheet is too big once opened. Save only the statement and add that.')
      return true
    } })
  } catch (e) { throw e instanceof CannotRead ? e : new CannotRead('This spreadsheet could not be opened. It may be damaged.') }
  const xml = (n: string) => (files[n] ? strFromU8(files[n]) : '')
  const shared = [...xml('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => texts(m[1]!))
  const styles = xml('xl/styles.xml'), codes = new Map([...styles.matchAll(/<numFmt\s[^>]*?numFmtId="(\d+)"[^>]*?formatCode="([^"]*)"/g)].map((m) => [+m[1]!, plain(m[2]!)]))
  const formats = [...(/<cellXfs[\s\S]*?<\/cellXfs>/.exec(styles)?.[0] ?? '').matchAll(/<xf\b[^>]*>/g)].map((m) => +(/numFmtId="(\d+)"/.exec(m[0])?.[1] ?? 0))
  const sheets = Object.keys(files).filter((n) => n.startsWith('xl/worksheets/')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  for (const name of sheets) {
    const rows: string[][] = []
    for (const r of xml(name).matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      const row: string[] = []
      for (const c of r[1]!.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = /\br="([A-Z]+)\d+"/.exec(c[1]!)?.[1], at = ref ? [...ref].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1 : row.length
        if (at >= MAX_COLS) continue
        const type = /\bt="(\w+)"/.exec(c[1]!)?.[1], v = /<v>([\s\S]*?)<\/v>/.exec(c[2] ?? '')?.[1] ?? ''
        while (row.length < at) row.push('')
        row[at] = type === 's' ? shared[+v] ?? '' : type === 'inlineStr' ? texts(c[2] ?? '') : type === 'str' ? plain(v) : type === 'b' ? '' : shown(v, formats[+(/\bs="(\d+)"/.exec(c[1]!)?.[1] ?? -1)] ?? 0, codes)
      }
      rows.push(row)
      if (rows.length > MAX_ROWS) break
    }
    if (rows.filter((r) => r.some((c) => c)).length > 1) return rows
  }
  throw new CannotRead('No rows were found in this spreadsheet.')
}

/** Show a stored number the way the sheet does: as a date, a month, or with its places. */
function shown(v: string, id: number, codes: Map<number, string>) {
  if (v === '' || !Number.isFinite(+v)) return v
  const code = codes.get(id) ?? ({ 1: '0', 2: '0.00', 3: '#,##0', 4: '#,##0.00', 9: '0%', 10: '0.00%', 14: 'm/d/yy', 15: 'd-mmm-yy', 16: 'd-mmm', 17: 'mmm-yy', 22: 'm/d/yy' } as Record<number, string>)[id] ?? (id >= 5 && id <= 8 || id >= 37 && id <= 44 ? '0.00' : '')
  const bare = code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, '')
  if (/[ymd]/i.test(bare) && !/[0#]/.test(bare)) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.round(+v * 864e5)), m = String(d.getUTCMonth() + 1).padStart(2, '0'), day = String(d.getUTCDate()).padStart(2, '0')
    return /d/i.test(bare) ? `${m}/${day}/${d.getUTCFullYear()}` : `${m}/${d.getUTCFullYear()}`
  }
  // Excel keeps 5% as 0.05.
  if (bare.includes('%')) return `${+(+v * 100).toPrecision(12)}%`
  const places = /\.(0+)/.exec(bare)?.[1]?.length
  // Files often hold 12.3 where the sheet shows 12.30. Never cut off places that are there.
  const own = String(+(+v).toPrecision(15)), has = own.split('.')[1]?.length ?? 0
  return places && has <= places ? (+v).toFixed(places) : own
}
