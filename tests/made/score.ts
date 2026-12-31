// node --disable-warning=ExperimentalWarning tests/made/score.ts <pages> <layout...>
import { cents } from '../../src/engine/money.ts'
import { pdfWords } from '../../src/engine/read/pdf.ts'
import { dayOf, gridOf, guess, pctOf, take, type Row } from '../../src/engine/read/table.ts'
import { layouts, pdf, rng, truth, type Truth } from './statements.ts'
const [pages = '20', ...names] = process.argv.slice(2)
const read = (r: Row): Record<keyof Truth, unknown> => ({ order: r.cells.order ?? '', invoice: r.cells.invoice ?? '', customer: (r.cells.customer ?? '').toLowerCase(), date: dayOf(r.cells.date ?? ''), sales: cents(r.cells.sales ?? ''), pct: pctOf(r.cells.pct ?? ''), commission: cents(r.cells.commission ?? '') })
for (const name of names) {
  const l = layouts[name]!, tally = [true, false].map(() => ({ right: 0, money: 0, extra: 0, unsure: 0, bad: {} as Record<string, number> })); let lines = 0
  for (let i = 0; i < +pages; i++) {
    const r = rng(i * 7919 + [...name].reduce((n, x) => n * 31 + x.charCodeAt(0), 7)), t = truth(r), grid = gridOf((await pdfWords(await pdf(t, l))).flatMap((p) => p.words))
    lines += t.length
    for (const [w, sums] of [true, false].entries()) {
      const g = guess(grid, 'statement', sums), rows = take(grid, 'statement', g).rows.map(read), s = tally[w]!
      if (!g.sure) s.unsure++
      s.extra += Math.max(0, rows.length - t.length)
      t.forEach((x, k) => {
        const got = rows[k], wrong = got ? (Object.keys(x) as (keyof Truth)[]).filter((f) => !l.lacks?.includes(f) && got[f] !== (f === 'customer' ? x.customer.toLowerCase() : x[f])) : ['row']
        if (!wrong.length) s.right++
        if (got?.commission === x.commission && got.sales === x.sales) s.money++
        for (const q of wrong) s.bad[q] = (s.bad[q] ?? 0) + 1
      })
    }
  }
  for (const [w, s] of tally.entries()) console.log(name.padEnd(10), w ? 'headings only' : 'ours         ', `all ${s.right}/${lines}  money ${s.money}/${lines}  extra ${s.extra}  unsure ${s.unsure}/${pages}`, JSON.stringify(s.bad))
}
