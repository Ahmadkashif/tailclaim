import type { Metadata } from "next";
import { Do } from "@/client/account-forms";
import { ListImport } from "@/client/list-import";
import { QuoteForm } from "@/client/order-form";
import { onPage } from "@/product/page";
import { nice, plural, usd } from "@/product/words";
export const metadata: Metadata = { title: "Quotes" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { b } = await onPage(params), won = new Map(b.orders.filter((o) => o.quote).map((o) => [o.quote!, o.no]));
  return (
    <>
      <p className="lead">{b.terms.tail.quoteDays === undefined ? "Your agreement does not mention quotes. Keep them here anyway: they show what you were working on when a line ends." : `A quote that becomes an order within ${plural(b.terms.tail.quoteDays, "day")} after the end still earns you commission. Keep the open ones here.`}</p>
      {b.quotes.length > 0 && <ul className="faults">{b.quotes.map((q) => <li key={q.id}><details><summary><span className="what"><b>{q.no}</b> <span>{q.customer}{q.product && `, ${q.product}`}, {nice(q.date)}</span></span><b className="n">{usd(q.amount)}</b></summary><QuoteForm principalId={b.p.id} quote={q} /><Do path={`/api/quotes/${q.id}`} method="DELETE" confirm={`Delete quote ${q.no}?`}>Delete this quote</Do></details><p>{won.has(q.no) ? `Became order ${won.get(q.no)}.` : "Still open."}</p></li>)}</ul>}
      <details className="sheet" open={!b.quotes.length}><summary>Add one quote</summary><QuoteForm principalId={b.p.id} /></details>
      <details className="sheet"><summary>Add many quotes</summary><ListImport principalId={b.p.id} kind="quotes" /></details>
    </>
  );
}
