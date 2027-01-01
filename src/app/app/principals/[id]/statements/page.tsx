import type { Metadata } from "next";
import Link from "next/link";
import { AddStatement } from "@/client/statement";
import { onPage } from "@/product/page";
import { nice, usd } from "@/product/words";
import { dayOf } from "@/server/zone";
export const metadata: Metadata = { title: "Statements" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { ws, b } = await onPage(params), sums = new Map<string, number>(); for (const l of b.lines) { const s = b.from.get(l.id)!; sums.set(s, (sums.get(s) ?? 0) + l.commission); }
  const list = [...b.statements].sort((x, y) => Number(x.state === "checked") - Number(y.state === "checked"));
  return (
    <>
      <section className="sheet" aria-labelledby="add"><h2 id="add">Add a statement</h2><AddStatement principalId={b.p.id} />{b.statements.length === 0 && <p><small>No statement at hand? <a href="/sample-statement.pdf" download>Download our made-up one</a> and try it.</small></p>}</section>
      {list.length > 0 && <table className="stack"><thead><tr><th scope="col">Statement</th><th scope="col">Covers up to</th><th scope="col">Checked</th><th scope="col" className="n">Commission</th></tr></thead><tbody>{list.map((s) => <tr key={s.id}><th scope="row"><Link href={`/app/statements/${s.id}`}>{s.file_name}</Link></th><td data-label="Covers up to">{nice(s.through) || "Not set"}</td><td data-label="Checked">{s.state === "draft" ? <b className="mark">Waits for you</b> : <>{nice(dayOf(ws, s.checked_at!))}<small>{s.checked_by}</small></>}</td><td className="n" data-label="Commission">{s.state === "draft" ? "" : usd(sums.get(s.id) ?? 0)}</td></tr>)}</tbody></table>}
    </>
  );
}
