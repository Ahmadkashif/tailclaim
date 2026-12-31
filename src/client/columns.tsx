"use client";
import { type Columns, type Field, FIELDS, type Kind } from "@/engine/read/table";
import type { Grid } from "@/engine/read/types";

/** The first rows as they were read, with a choice above each column for what it holds. */
export function ColumnChooser({ grid, head, columns, kind, set }: { grid: Grid; head: number; columns: Columns; kind: Kind; set: (head: number, c: Columns) => void }) {
  const wide = Math.max(1, ...grid.rows.map((r) => r.length)), from = Math.max(0, Math.min(head, grid.rows.length - 1)), rows = grid.rows.slice(from, from + 6), at = (i: number) => (Object.entries(columns).find(([, v]) => v === i)?.[0] ?? "");
  const missing = FIELDS[kind].filter((f) => f.need && columns[f.field] === undefined);
  return (
    <div className="chooser">
      {missing.length > 0 && <p className="note">Choose the column for: {missing.map((f) => f.label.toLowerCase()).join(", ")}.</p>}
      <div className="scroll" tabIndex={0} role="region" aria-label="Columns as read"><table>
        <thead><tr>{Array.from({ length: wide }, (_, i) => <th key={i} scope="col"><select aria-label={`Column ${i + 1}${grid.rows[from]?.[i] ? `, headed ${grid.rows[from]![i]}` : ""}`} value={at(i)} onChange={(e) => { const c = Object.fromEntries(Object.entries(columns).filter(([k, v]) => v !== i && k !== e.target.value)) as Columns; if (e.target.value) c[e.target.value as Field] = i; set(head, c); }}><option value="">Leave out</option>{FIELDS[kind].map((f) => <option key={f.field} value={f.field}>{f.label}</option>)}</select></th>)}</tr></thead>
        <tbody>{rows.map((r, n) => <tr key={n} className={n === 0 && head >= 0 ? "was-head" : undefined}>{Array.from({ length: wide }, (_, i) => <td key={i}>{r[i]}</td>)}</tr>)}</tbody>
      </table></div>
      <p className="row"><button type="button" className="quiet" disabled={head < 0} onClick={() => set(head - 1, columns)}>Headings are one row higher</button><button type="button" className="quiet" disabled={head >= grid.rows.length - 2} onClick={() => set(head + 1, columns)}>One row lower</button></p>
    </div>
  );
}
