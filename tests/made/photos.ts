// Rough pictures of made-up statements: node --disable-warning=ExperimentalWarning tests/made/photos.ts <pages for each layout> [folder to keep the pictures in]
import { writeFileSync } from 'node:fs'
import sharp from 'sharp'
import { cents } from '../../src/engine/money.ts'
import { drawPages, readTable } from '../../src/engine/read/pages.ts'
import { dayOf, guess, pctOf, take } from '../../src/engine/read/table.ts'
import { layouts, pdf, rng, truth, type Truth } from './statements.ts'

/** Tilt, uneven light, blur and a phone's compression. */
export async function rough(page: Uint8Array, r: () => number) {
  const tilt = (r() - 0.5) * 4, { data, info } = await sharp(page).rotate(tilt, { background: '#8a8378' }).toBuffer({ resolveWithObject: true }), { width: w, height: h } = info
  const shade = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="${r().toFixed(2)}" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#${['b8b0a4', 'cfc8bc', 'a9a49c'][Math.floor(r() * 3)]}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`)
  return sharp(data).composite([{ input: shade, blend: 'multiply' }]).blur(0.5 + r() * 0.8).jpeg({ quality: 62 + Math.floor(r() * 25) }).toBuffer()
}
if (import.meta.main) {
  const [per = '6', keep] = process.argv.slice(2), sum = { lines: 0, money: 0, all: 0, unsure: 0, caught: 0, badPages: 0, pages: 0, failed: 0, ms: 0 }
  for (const [name, l] of Object.entries(layouts)) {
    let money = 0, all = 0, lines = 0; const bad: Record<string, number> = {}
    for (let i = 0; i < +per; i++) {
      const r = rng(i * 104_729 + name.length * 31 + name.charCodeAt(1) * 977), t = truth(r), picture = await rough((await drawPages(await pdf(t, l), 1))[0]!, r), from = Date.now()
      if (keep && !i) writeFileSync(`${keep}/${name}.jpg`, picture)
      sum.pages++; lines += t.length
      try {
        const got = await readTable(new Uint8Array(picture), 'image/jpeg'), g = guess(got.grid, 'statement'), rows = take(got.grid, 'statement', g).rows
        sum.ms += Date.now() - from; if (!g.sure) sum.unsure++
        let right = 0
        t.forEach((x, k) => {
          const c = rows[k]?.cells ?? {}, read: Record<string, unknown> = { order: c.order ?? '', invoice: c.invoice ?? '', customer: (c.customer ?? '').toLowerCase(), date: dayOf(c.date ?? ''), sales: cents(c.sales ?? ''), pct: pctOf(c.pct ?? ''), commission: cents(c.commission ?? '') }
          const wrong = (Object.keys(x) as (keyof Truth)[]).filter((f) => !l.lacks?.includes(f) && read[f] !== (f === 'customer' ? x.customer.toLowerCase() : x[f]))
          if (!wrong.length) all++
          if (read.sales === x.sales && read.commission === x.commission) { money++; right++ }
          for (const f of wrong) bad[f] = (bad[f] ?? 0) + 1
        })
        if (right < t.length) { sum.badPages++; const total = rows.reduce((n, x) => n + (cents(x.cells.commission ?? '') ?? 0), 0); if (total !== t.reduce((n, x) => n + x.commission, 0)) sum.caught++ }
      } catch (e) { sum.failed++; sum.badPages++; console.log(name, i, (e as Error).message) }
    }
    sum.lines += lines; sum.money += money; sum.all += all
    console.log(name.padEnd(9), `money ${money}/${lines}  everything ${all}/${lines}`, JSON.stringify(bad))
  }
  console.log(JSON.stringify(sum), `${Math.round(sum.ms / sum.pages / 100) / 10} s a page`)
}
