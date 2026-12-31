"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { monthEnd } from "@/engine/dates";
import { cents, dollars } from "@/engine/money";
import { type Columns, dayOf, pctOf, take, throughOf } from "@/engine/read/table";
import type { LineRow, StoredGrid, StoredPage } from "@/product/records";
import { Area, money, percent, plainMoney } from "./bits";
import { ColumnChooser } from "./columns";
import { Field, Form } from "./form";
import { send } from "./send";

type Made = { statement: { id: string } };
export function AddStatement({ principalId }: { principalId: string }) {
  const router = useRouter(), at = `/api/principals/${principalId}/statements`, open = (m: Made) => router.push(`/app/statements/${m.statement.id}`);
  return (
    <div className="split even">
      <Form button="Read this statement" action={async (_, f) => { open(await send<Made>(at, new FormData(f))); return "Read. Opening it now."; }}>
        <Field label="Commission statement" name="file" type="file" accept="application/pdf,.xlsx,.csv,.txt,image/jpeg,image/png,image/webp" hint="PDF, Excel (.xlsx), CSV or a photo, up to 20 MB. A photo can take half a minute." />
      </Form>
      <Form button="Read these rows" action={async (v) => { open(await send<Made>(at, { text: v.text })); }}>
        <Area label="Or paste the rows" name="text" rows={4} required hint="Copy them with their headings." />
      </Form>
      <Form button="Type one in" className="across quiet-form" action={async () => { open(await send<Made>(at, { typed: true })); }} />
    </div>
  );
}

type Row = { key: number; order: string; invoice: string; customer: string; date: string; sales: string; pct: string; commission: string; wrong: string[] };
let next = 1;
const blank = (): Row => ({ key: next++, order: "", invoice: "", customer: "", date: "", sales: "", pct: "", commission: "", wrong: [] });
const CELLS = [["customer", "Customer"], ["order", "Order"], ["invoice", "Invoice"], ["date", "Invoice date"], ["sales", "Sales, $"], ["pct", "Rate, %"], ["commission", "Commission, $"]] as const;

export function CheckStatement({ id, back, grid, columns: first, pages, saved, through, total }: { id: string; back: string; grid: StoredGrid | null; columns: Columns; pages: StoredPage[]; /** Lines that were checked before. */ saved: LineRow[] | null; through: string | null; total: number | null }) {
  const router = useRouter(), [columns, setColumns] = useState(first), [head, setHead] = useState(grid?.head ?? -1);
  const read = (h: number, c: Columns) => { const t = take(grid!, "statement", { head: h, columns: c }); return { total: t.total, rows: t.rows.map(({ cells: x, wrong }): Row => ({ key: next++, order: x.order ?? "", invoice: x.invoice ?? "", customer: x.customer ?? "", date: dayOf(x.date ?? "") ?? "", sales: plainMoney(cents(x.sales ?? "")), pct: String(pctOf(x.pct ?? "") ?? ""), commission: plainMoney(cents(x.commission ?? "")), wrong })) }; };
  const [start] = useState(() => (saved ? { total, rows: saved.map((l): Row => ({ key: next++, order: l.order_no, invoice: l.invoice, customer: l.customer, date: l.invoice_date ?? "", sales: plainMoney(l.sales), pct: l.pct === null ? "" : String(l.pct), commission: plainMoney(l.commission), wrong: [] })) } : grid ? read(head, columns) : { total: null, rows: [blank()] }));
  const [rows, setRows] = useState(start.rows), [printed, setPrinted] = useState(plainMoney(start.total)), [day, setDay] = useState(() => through ?? (grid && throughOf(grid, grid.head)) ?? (rows.some((r) => r.date) ? monthEnd(rows.map((r) => r.date).sort().at(-1)!) : ""));
  const [agree, setAgree] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const sum = useMemo(() => rows.reduce((n, r) => n + (cents(r.commission) ?? 0), 0), [rows]), want = cents(printed), off = want !== null && want !== sum;
  const edit = (key: number, f: (typeof CELLS)[number][0], v: string) => setRows(rows.map((r) => (r.key === key ? { ...r, [f]: v, wrong: [] } : r)));
  const save = async () => {
    setBusy(true); setError("");
    try {
      if (!day) throw new Error("Give the last day this statement covers.");
      const lines = rows.map((r, i) => ({ order_no: r.order, invoice: r.invoice, customer: r.customer, invoice_date: r.date || null, sales: r.sales.trim() ? money(r.sales, `Line ${i + 1}, sales`) : null, pct: r.pct.trim() ? percent(r.pct, `Line ${i + 1}, rate`) : null, commission: money(r.commission, `Line ${i + 1}, commission`) }));
      await send(`/api/statements/${id}`, { through: day, total: printed.trim() ? money(printed, "Total") : null, lines, agree }, "PUT");
      router.push(back); router.refresh();
    } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  return (
    <>
      {grid && <details className="sheet" open={!saved && !grid.sure}><summary>Which column is which</summary><p>{grid.sure ? "Sales times rate came out as the commission on these rows, so the money columns are most likely right." : "We could not prove the columns from the sums. Please look at each one."} Changing a column reads the lines again, and drops what you corrected below.</p>
        <ColumnChooser grid={grid} head={head} columns={columns} kind="statement" set={(h, c) => { setHead(h); setColumns(c); const r = read(h, c); setRows(r.rows); setPrinted(plainMoney(r.total)); }} /></details>}
      {pages.some((p) => p.file) && <details className="sheet"><summary>Show the page</summary><div className="pages">{pages.map((p, i) => p.file && <img key={p.file} src={`/api/files/${p.file}`} width={p.width} height={p.height} alt={`Page ${i + 1} of the statement`} loading="lazy" />)}</div></details>}
      <section className="sheet" aria-labelledby="lines"><h2 id="lines">Lines</h2>
        {grid?.unsure.length ? <p className="note">Hard to read on the picture: {grid.unsure.slice(0, 12).join(", ")}. Compare them with the page.</p> : null}
        {rows.length === 0 && <p>No lines were found with these columns. Choose the commission column above, or add lines by hand.</p>}
        <div className="scroll" tabIndex={0} role="region" aria-label="Statement lines"><table className="edit-lines"><thead><tr>{CELLS.map(([k, l]) => <th key={k} scope="col">{l}</th>)}<th scope="col"><span className="hide">Remove</span></th></tr></thead><tbody>
          {rows.map((r, i) => <tr key={r.key} className={r.wrong.length ? "look" : undefined}>{CELLS.map(([k, l]) => <td key={k} data-label={l}><input aria-label={`${l}, line ${i + 1}`} type={k === "date" ? "date" : "text"} inputMode={k === "sales" || k === "pct" || k === "commission" ? "decimal" : undefined} className={k === "sales" || k === "pct" || k === "commission" ? "n" : undefined} value={r[k]} onChange={(e) => edit(r.key, k, e.target.value)} maxLength={200} />{k === "commission" && r.wrong.map((w) => <small key={w} className="mark">{w}</small>)}</td>)}<td><button type="button" className="quiet" aria-label={`Remove line ${i + 1}`} onClick={() => setRows(rows.filter((x) => x.key !== r.key))}>Remove</button></td></tr>)}
        </tbody></table></div>
        <p><button type="button" className="quiet" onClick={() => setRows([...rows, { ...blank(), customer: rows.at(-1)?.customer ?? "" }])}>Add a line</button></p>
      </section>
      <section className="sheet" aria-labelledby="sum"><h2 id="sum">Does it add up?</h2>
        <div className="fields">
          <Field label="Last day it covers" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
          <Field label="Total printed on it, $" value={printed} onChange={(e) => setPrinted(e.target.value)} required={false} inputMode="decimal" hint="Leave it empty if it prints none." />
          <p data-part="field"><b className="as-label">These lines come to</b><span className="figure">{dollars(sum)}</span></p>
        </div>
        {off && <div className="note"><p>The lines and the printed total differ by {dollars(Math.abs(want - sum))}. Look for a line that is missing or was read wrongly.</p><label className="tick"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />The statement itself is wrong. Keep it as it is.</label></div>}
        <p role="alert">{error}</p>
        <p><button type="button" disabled={busy || (off && !agree)} onClick={save}>{saved ? "Save and check again" : "Check it against my orders"}</button></p>
      </section>
    </>
  );
}
