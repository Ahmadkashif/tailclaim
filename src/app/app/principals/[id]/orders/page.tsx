import type { Metadata } from "next";
import Link from "next/link";
import { ListImport } from "@/client/list-import";
import { OrderForm } from "@/client/order-form";
import { onPage } from "@/product/page";
import { nice, plural, usd } from "@/product/words";
export const metadata: Metadata = { title: "Orders" };

const SIZE = 100;
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string; find?: string }> }) {
  const { b } = await onPage(params), q = await searchParams, find = (q.find ?? "").trim().toLowerCase(), all = b.orders.filter((o) => !find || `${o.no} ${o.customer} ${o.product} ${o.shipments.map((s) => s.invoice).join(" ")}`.toLowerCase().includes(find));
  const pages = Math.max(1, Math.ceil(all.length / SIZE)), page = Math.min(pages, Math.max(1, Math.floor(Number(q.page)) || 1)), at = `/app/principals/${b.p.id}/orders`, link = (n: number) => `${at}?${new URLSearchParams({ ...(find && { find }), page: String(n) })}`;
  return (
    <>
      {b.orders.length === 0 ? <section className="sheet"><h2>Add your orders</h2><p>We need the order number, the customer, the amount, and when it was placed and shipped.</p><ListImport principalId={b.p.id} kind="orders" /></section> : <>
        <form className="find" role="search"><label htmlFor="find">Find an order</label><input id="find" name="find" type="search" defaultValue={q.find} placeholder="Number, customer or invoice" /><button type="submit" className="quiet">Find</button></form>
        <p>{find ? `${plural(all.length, "order")} found.` : `${plural(all.length, "order")}, ${usd(all.reduce((n, o) => n + o.amount, 0))} of sales.`}</p>
        {all.length > 0 && <div className="scroll" tabIndex={0} role="region" aria-label="Orders"><table className="stack"><thead><tr><th scope="col">Order</th><th scope="col">Customer</th><th scope="col">Placed</th><th scope="col">Shipped</th><th scope="col" className="n">Amount</th></tr></thead><tbody>{all.slice((page - 1) * SIZE, page * SIZE).map((o) => { const gone = o.shipments.reduce((n, s) => n + s.amount, 0); return <tr key={o.id}><th scope="row"><Link href={`${at}/${o.id}`}>{o.no}</Link></th><td data-label="Customer">{o.customer}{o.product && <small>{o.product}</small>}</td><td data-label="Placed">{nice(o.placed) || <span className="mark">No date</span>}</td><td data-label="Shipped">{o.cancelled ? `Cancelled ${nice(o.cancelled)}` : !o.shipments.length ? "Not yet" : gone >= o.amount ? nice(o.shipments.at(-1)!.date) : `${usd(gone)} so far`}</td><td className="n" data-label="Amount">{usd(o.amount)}</td></tr>; })}</tbody></table></div>}
        {pages > 1 && <nav className="row" aria-label="Pages">{page > 1 && <Link href={link(page - 1)}>Newer</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link href={link(page + 1)}>Older</Link>}</nav>}</>}
      {b.orders.length > 0 && <details className="sheet"><summary>Add many orders</summary><p>Orders that are already here are filled in with new shipments and payment dates. Nothing is doubled.</p><ListImport principalId={b.p.id} kind="orders" /></details>}
      <details className="sheet"><summary>Add one order</summary><OrderForm principalId={b.p.id} askPaid={b.terms.earned === "paid"} /></details>
    </>
  );
}
