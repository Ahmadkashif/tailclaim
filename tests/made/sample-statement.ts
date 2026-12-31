// Writes the made-up statement that visitors can download: node --disable-warning=ExperimentalWarning tests/made/sample-statement.ts
import { writeFileSync } from 'node:fs'
import { layouts, pdf, type Truth } from './statements.ts'
const line = (customer: string, invoice: string, date: string, order: string, sales: number, pct: number): Truth => ({ customer, invoice, date, order, sales, pct, commission: Math.round((sales * pct) / 100) })
const rows = [line('Birch Industrial', '88121', '2026-10-06', 'HV-5101', 1_842_000, 4), line('Delmar Controls', '88140', '2026-10-13', 'HV-5108', 964_550, 7), line('Harbor Fluid Power', '88152', '2026-10-19', 'HV-5112', 715_825, 5), line('Keystone Supply', '88160', '2026-10-27', 'HV-5120', 2_270_000, 5)]
writeFileSync('public/sample-statement.pdf', await pdf(rows, { ...layouts.plain!, title: ['Hartwell Valve Company (made up)', 'Commission Statement', 'Period ending 10/31/2026'] }))
