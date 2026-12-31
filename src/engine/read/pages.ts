import { CannotRead, pdfWords } from './pdf.ts'
import { photoWords } from './photo.ts'
import { csvRows, xlsxRows } from './sheet.ts'
import { gridOf } from './table.ts'
import type { Grid, Word } from './types.ts'

export type How = 'text' | 'picture' | 'table'
/** `picture` is shown beside the correction screen. A table has none: its cells are shown instead. */
export type Page = { width: number; height: number; picture: Uint8Array | null }
export type ReadResult = { how: How; grid: Grid; pages: Page[]; unsure: string[] }

export const PHOTO_PAGES = 12
const SHEET = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

/** Read one table, whatever kind of file it came in. Nothing leaves this computer. */
export async function readTable(bytes: Uint8Array, type: string): Promise<ReadResult> {
  if (type === 'text/csv' || type === 'text/plain' || type === SHEET) {
    return { how: 'table', grid: tableGrid(type === SHEET ? xlsxRows(bytes) : csvRows(new TextDecoder().decode(bytes))), pages: [], unsure: [] }
  }
  if (type.startsWith('image/')) {
    const p = await photoWords(Buffer.from(bytes))
    return done('picture', p.words, [{ width: p.width, height: p.height, picture: await small(p.picture) }])
  }
  const found = await pdfWords(bytes), scans = found.filter((p) => p.words.length < 8).length
  if (scans > PHOTO_PAGES) throw new CannotRead(`This PDF has ${scans} scanned pages. The limit for scans is ${PHOTO_PAGES}. Split it and add each part.`)
  const pictures = await drawPages(bytes, found.length), words: Word[] = [], pages: Page[] = []
  let how: How = 'text'
  for (const [i, p] of found.entries()) {
    if (p.words.length >= 8) { words.push(...p.words); pages.push({ width: p.width, height: p.height, picture: await small(pictures[i]!) }); continue }
    how = 'picture'
    const r = await photoWords(Buffer.from(pictures[i]!), i + 1)
    words.push(...r.words); pages.push({ width: r.width, height: r.height, picture: await small(r.picture) })
  }
  return done(how, words, pages)
}

export const MAX_ROWS = 5000
/** A spreadsheet or a paste has its columns already. */
export function tableGrid(rows: string[][]): Grid {
  const full = rows.map((r) => r.slice(0, 60).map((c) => c.trim().slice(0, 300)))
  while (full.length && !full.at(-1)!.some(Boolean)) full.pop()
  if (full.length > MAX_ROWS) throw new CannotRead(`This table has ${full.length.toLocaleString('en-US')} rows. The limit is ${MAX_ROWS.toLocaleString('en-US')} at a time. Split it and add each part.`)
  if (!full.some((r) => r.filter(Boolean).length > 1)) throw new CannotRead('We could not find a table here. Copy the rows with their headings, and try again.')
  const wide = Math.max(...full.map((r) => r.length))
  return { rows: full.map((r) => [...r, ...Array<string>(wide - r.length).fill('')]), places: full.map(() => null) }
}

function done(how: How, words: Word[], pages: Page[]): ReadResult {
  const grid = gridOf(words)
  if (!grid.rows.some((r) => r.filter((c) => /\d/.test(c)).length > 1)) throw new CannotRead(how === 'picture'
    ? 'We could not find a table in this picture. Lay the page flat in good light, fill the frame, and try again. You can also paste or type the rows.'
    : 'We could not find a table in this file. Check that it is the page with the amounts. You can also paste or type the rows.')
  return { how, grid, pages, unsure: words.filter((w) => (w.sure ?? 1) < 0.6 && /\d/.test(w.text)).map((w) => w.text) }
}

async function small(picture: Uint8Array) {
  const { default: sharp } = await import('sharp')
  return new Uint8Array(await sharp(picture).resize(1700, 2200, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 72 }).toBuffer())
}

/** Draw each page about as sharp as an office scanner would. */
export async function drawPages(bytes: Uint8Array, count: number): Promise<Uint8Array[]> {
  const { getDocument, VerbosityLevel } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const { createCanvas } = await import('@napi-rs/canvas')
  const { join } = await import('node:path')
  const fonts = `${join(process.cwd(), 'node_modules/pdfjs-dist/standard_fonts')}/`
  const task = getDocument({ data: new Uint8Array(bytes), standardFontDataUrl: fonts, disableFontFace: true, verbosity: VerbosityLevel.ERRORS })
  try {
    const doc = await task.promise, out: Uint8Array[] = []
    for (let n = 1; n <= count; n++) {
      const page = await doc.getPage(n), one = page.getViewport({ scale: 1 })
      const view = page.getViewport({ scale: Math.min(2.6, 2400 / Math.max(one.width, one.height)) })
      const canvas = createCanvas(Math.ceil(view.width), Math.ceil(view.height))
      await page.render({ canvas: canvas as unknown as HTMLCanvasElement, viewport: view, background: '#fff' }).promise
      out.push(new Uint8Array(await canvas.encode('png')))
      page.cleanup()
    }
    return out
  } finally { await task.destroy() }
}
