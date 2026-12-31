"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { type Guess, take } from "@/engine/read/table";
import type { Grid } from "@/engine/read/types";
import type { ImportResult } from "@/product/records";
import { Area } from "./bits";
import { ColumnChooser } from "./columns";
import { Field, Form } from "./form";
import { send } from "./send";

const EXAMPLE = { orders: "Order No\tCustomer\tProduct\tOrder Date\tAmount\tInvoice\tShip Date\tInvoiced Amount", quotes: "Quote No\tCustomer\tProduct\tQuote Date\tAmount" };
/** Add many orders or quotes from a file or a paste. Nothing is saved until the rows are agreed to. */
export function ListImport({ principalId, kind }: { principalId: string; kind: "orders" | "quotes" }) {
  const router = useRouter(), [found, setFound] = useState<{ grid: Grid; guess: Guess } | null>(null), [out, setOut] = useState<ImportResult | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const rows = useMemo(() => (found ? take(found.grid, kind, found.guess).rows : []), [found, kind]), bad = rows.filter((r) => r.wrong.length);
  if (found) return (
    <div>
      <h3>Check the columns</h3>
      <p>We found {rows.length} {rows.length === 1 ? kind.slice(0, -1) : kind} rows. Look at the choice above each column.</p>
      <ColumnChooser grid={found.grid} head={found.guess.head} columns={found.guess.columns} kind={kind} set={(head, columns) => setFound({ ...found, guess: { ...found.guess, head, columns } })} />
      {bad.length > 0 && <div className="note"><p>{bad.length} {bad.length === 1 ? "row has" : "rows have"} something we can&apos;t read, and will be left out if it is needed:</p><ul>{bad.slice(0, 5).map((r) => <li key={r.at}>Row {r.at + 1}: {r.wrong.join(" ")}</li>)}</ul></div>}
      <p className="row"><button type="button" disabled={busy || !rows.length} onClick={async () => {
        setBusy(true); setError("");
        try { setOut(await send<ImportResult>(`/api/principals/${principalId}/import`, { kind, rows: rows.map((r) => r.cells) })); setFound(null); router.refresh(); } catch (e) { setError((e as Error).message); }
        setBusy(false);
      }}>Add {rows.length} rows</button><button type="button" className="quiet" onClick={() => setFound(null)}>Start again</button></p>
      <p role="alert">{error}</p>
    </div>
  );
  return (
    <div className="split even">
      {out && <div className="note good across" role="status"><p>{out.added} added{out.updated ? `, ${out.updated} already here and filled in` : ""}{out.skipped.length ? `, ${out.skipped.length} left out` : ""}.</p>{out.skipped.length > 0 && <ul>{out.skipped.slice(0, 20).map((s) => <li key={`${s.row}${s.why}`}>Row {s.row}: {s.why}</li>)}{out.skipped.length > 20 && <li>And {out.skipped.length - 20} more.</li>}</ul>}</div>}
      <Form button="Read these rows" action={async (v) => { setOut(null); setFound(await send("/api/read", { kind, text: v.text })); }}>
        <Area label="Paste from Excel or Sheets" name="text" rows={6} required placeholder={EXAMPLE[kind]} hint="Copy the rows with their headings." />
      </Form>
      <Form button="Read this file" action={async (_, f) => { setOut(null); const d = new FormData(f); d.set("kind", kind); setFound(await send("/api/read", d)); }}>
        <Field label="Or choose a file" name="file" type="file" accept=".xlsx,.csv,.txt,application/pdf,image/jpeg,image/png,image/webp" hint="Excel (.xlsx), CSV, PDF or a photo, up to 20 MB. The file itself is not kept." />
      </Form>
    </div>
  );
}
