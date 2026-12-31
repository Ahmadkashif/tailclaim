import type { Word } from './types.ts'

export type PdfPage = { words: Word[]; width: number; height: number }
export class CannotRead extends Error {}

/** Take the words and their places out of a PDF that has text in it. A scan gives pages with no words. */
export async function pdfWords(bytes: Uint8Array, maxPages = 40): Promise<PdfPage[]> {
  const { getDocument, VerbosityLevel } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const task = getDocument({ data: new Uint8Array(bytes), useSystemFonts: false, disableFontFace: true, verbosity: VerbosityLevel.ERRORS })
  try {
    const doc = await task.promise.catch((e: Error) => {
      throw new CannotRead(e.name === 'PasswordException' ? 'This PDF has a password. Save a copy without one and add that.' : 'This PDF could not be opened. It may be damaged.')
    })
    if (doc.numPages > maxPages) throw new CannotRead(`This PDF has ${doc.numPages} pages. The limit is ${maxPages}.`)
    const pages: PdfPage[] = []
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n), view = page.getViewport({ scale: 1 })
      const words: Word[] = []
      for (const item of (await page.getTextContent()).items) {
        if (!('str' in item) || !item.str.trim()) continue
        const [a, b, , , e, f] = item.transform as number[]
        const [x, y] = view.convertToViewportPoint(e!, f!) as [number, number]
        if (Math.abs(b!) > Math.abs(a!)) continue // sideways text
        const h = item.height || Math.hypot(a!, b!)
        words.push(...split(item.str, x, item.width, y - h * 0.75, y + h * 0.2, n))
      }
      pages.push({ words: glue(words), width: view.width, height: view.height })
      page.cleanup()
    }
    return pages
  } finally { await task.destroy() }
}

/** Rough letter widths, to place each word inside a longer run of text. */
const wide = (c: string) => (/[ilj.,:;'|!]/.test(c) ? 0.28 : c === ' ' ? 0.28 : /[MW@%]/.test(c) ? 0.88 : /[A-Z]/.test(c) ? 0.68 : /[()\-tfr]/.test(c) ? 0.34 : 0.55)

function split(s: string, x: number, width: number, y0: number, y1: number, page: number): Word[] {
  const total = [...s].reduce((t, c) => t + wide(c), 0) || 1, out: Word[] = []
  let at = 0, word = '', from = 0
  for (const c of `${s} `) {
    if (/\s/.test(c)) { if (word) out.push({ text: word, x0: x + (from / total) * width, x1: x + (at / total) * width, y0, y1, page }); word = '' }
    else { if (!word) from = at; word += c }
    at += wide(c)
  }
  return out
}

/** Some PDFs print a word in pieces. Put pieces that touch back together. */
function glue(words: Word[]) {
  const out: Word[] = []
  for (const w of words) {
    const last = out.at(-1), h = w.y1 - w.y0
    if (last && Math.abs(last.y1 - w.y1) < h * 0.1 && Math.abs(w.x0 - last.x1) < h * 0.08) { last.text += w.text; last.x1 = w.x1 } else out.push({ ...w })
  }
  return out
}
