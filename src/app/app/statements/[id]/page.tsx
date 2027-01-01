import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { CheckStatement } from "@/client/statement";
import { askOwner, canDelete } from "@/product/finished";
import { checkedBefore, type KeptLine, WHY } from "@/product/kept";
import { columnsOf, principal, statementLines, type StatementRow, type StoredGrid, type StoredPage } from "@/product/records";
import { nice, usd } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { dayOf } from "@/server/zone";
export const metadata: Metadata = { title: "Statement" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const ws = await pageWorkspace(), s = ws.data.find<StatementRow>("statement", (await params).id);
  if (!s) notFound();
  const p = principal(ws, s.principal_id), grid = JSON.parse(s.grid) as StoredGrid, before = checkedBefore(ws.data, s.id), list = `/app/principals/${p.id}/statements`;
  return (
    <>
      <p className="back"><Link href={list}>{p.name}, statements</Link></p>
      <h1>{s.state === "draft" ? "Is this what the statement says?" : s.file_name}</h1>
      <p className="lead">{s.state === "draft" ? <>We read <b>{s.file_name}</b>. Correct anything that differs from the page, then check it.</> : <>Checked by {s.checked_by}, {nice(dayOf(ws, s.checked_at!))}. You can correct it and check again.</>}{s.file_id && <> <a href={`/api/files/${s.file_id}`} download>Download the file</a></>}</p>
      <CheckStatement id={s.id} back={s.state === "draft" ? `/app/principals/${p.id}` : list} grid={grid.rows ? grid : null} columns={columnsOf(s)} pages={JSON.parse(s.pages) as StoredPage[]} saved={s.state === "checked" ? statementLines(ws, s.id) : null} through={s.through} total={s.total} />
      {before.length > 0 && <section className="sheet" aria-labelledby="before"><h2 id="before">Checked before</h2>{before.map((v) => <details key={v.id}><summary>Checked by {v.checked_by}, {nice(dayOf(ws, v.checked_at))}</summary><p>Changed by {v.changed_by}, {nice(dayOf(ws, v.created_at))}.{v.through && ` It covered sales up to ${nice(v.through)}.`}{v.total !== null && ` Total ${usd(v.total)}.`}</p>
        <ul>{(JSON.parse(v.lines) as KeptLine[]).map((l, i) => <li key={i}>{[l.order_no && `Order ${l.order_no}`, l.invoice && `invoice ${l.invoice}`, l.customer].filter(Boolean).join(", ") || "No order number"}: {usd(l.commission)}</li>)}</ul></details>)}</section>}
      {canDelete(ws, s) ? <p className="danger"><Do path={`/api/statements/${s.id}`} method="DELETE" confirm="Delete this statement and its lines?" then={list}>Delete this statement</Do></p> : <p>{WHY.statement} {askOwner(ws)}</p>}
    </>
  );
}
