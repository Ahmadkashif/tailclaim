import type { Metadata } from "next";
import Link from "next/link";
import { book, type PrincipalRow } from "@/product/records";
import { nice, plural, usd } from "@/product/words";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Principals" };

export default async function Page() {
  const ws = await pageWorkspace(), all = ws.data.list<PrincipalRow>("principal", { order: "name", limit: 10_000 }).map((p) => book(ws, p.id));
  if (!all.length) return (
    <>
      <h1>Start with one principal</h1>
      <p className="lead">Pick the line you trust least, or one that just ended. You need its agreement, your orders and its last statements.</p>
      <ol className="first">
        <li><h2>The agreement</h2><p>Type in the rate, when you are paid, and what it says about orders after the end.</p></li>
        <li><h2>Your orders</h2><p>Paste them from Excel, or add a file.</p></li>
        <li><h2>Its statements</h2><p>Add the PDFs or spreadsheets. We match each line to your orders and show what is short.</p></li>
      </ol>
      <p><Link className="button" href="/app/principals/new">Add your first principal</Link></p>
    </>
  );
  const lines = all.filter((b) => !b.p.ended_on), over = all.filter((b) => b.p.ended_on), short = lines.reduce((n, b) => n + b.openShort, 0), left = over.reduce((n, b) => n + b.left, 0);
  return (
    <>
      <div className="row apart"><h1>What your principals owe you</h1><Link className="button" href="/app/principals/new">Add a principal</Link></div>
      <dl className="sums"><div><dt>Short on statements</dt><dd>{usd(short)}</dd></div><div><dt>Owed from lines that ended</dt><dd>{usd(left)}</dd></div></dl>
      {[["Your lines", lines] as const, ["Lines that ended", over] as const].map(([title, list]) => list.length > 0 && (
        <section key={title}><h2>{title}</h2>
          <ul className="lines">{list.map((b) => { const drafts = b.statements.filter((s) => s.state === "draft"), to = b.p.ended_on ? `/app/principals/${b.p.id}/end` : `/app/principals/${b.p.id}`; return (
            <li key={b.p.id}><Link href={to}><b>{b.p.name}</b><span>{b.p.ended_on ? `Ended ${nice(b.p.ended_on)}` : b.through ? `Checked through ${nice(b.through)}` : "No statement checked yet"}. {plural(b.orders.length, "order")}.</span></Link>
              <p className="amount">{b.p.ended_on ? <><b>{usd(b.left)}</b><span>left to collect</span></> : b.openShort ? <><b>{usd(b.openShort)}</b><span>short on {plural(b.open.length, "order")}</span></> : <span>{b.back.length || b.noRate || b.looseShort ? "Not settled yet" : b.through ? "Nothing short" : "Nothing to check yet"}</span>}</p>
              {drafts.length > 0 && <p className="todo"><Link href={`/app/statements/${drafts[0]!.id}`}>{drafts.length === 1 ? "A statement waits" : `${drafts.length} statements wait`} to be checked</Link></p>}
              {!!b.claim?.decide && <p className="todo"><Link href={to}>{plural(b.claim.items.filter((i) => i.group === "decide").length, "order")} for you to decide</Link></p>}
            </li>); })}</ul></section>))}
    </>
  );
}
