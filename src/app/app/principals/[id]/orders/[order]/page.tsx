import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { OrderForm } from "@/client/order-form";
import { onPage } from "@/product/page";
import type { OrderRow } from "@/product/records";
import { nice, usd } from "@/product/words";
export const metadata: Metadata = { title: "Order" };
export default async function Page({ params }: { params: Promise<{ id: string; order: string }> }) {
  const { order } = await params, { ws, b } = await onPage(params), o = b.orders.find((x) => x.id === order), row = o && ws.data.find<OrderRow>("sales_order", o.id);
  if (!o || !row) notFound();
  const mine = b.checked.results.filter((r) => r.earning.orderId === o.id);
  return (
    <>
      <h2>Order {o.no}, {o.customer}</h2>
      {mine.length > 0 && <table className="stack"><thead><tr><th scope="col">Part</th><th scope="col" className="n">Sales</th><th scope="col" className="n">Commission</th><th scope="col" className="n">Paid</th><th scope="col">Where it stands</th></tr></thead><tbody>{mine.map((r) => <tr key={r.earning.id}><th scope="row">{r.earning.invoice ? `Invoice ${r.earning.invoice}` : r.earning.shipped ? nice(r.earning.shipped) : "Not shipped"}</th><td className="n" data-label="Sales">{usd(r.earning.sales)}</td><td className="n" data-label="Commission">{usd(r.earning.commission)}</td><td className="n" data-label="Paid">{usd(r.paid)}</td><td data-label="Where it stands">{r.state === "right" ? ["Right to the cent.", ...r.why].join(" ") : r.why.join(" ")}</td></tr>)}</tbody></table>}
      <section className="sheet"><h2>Change it</h2><OrderForm principalId={b.p.id} order={o} note={row.note} askPaid={b.terms.earned === "paid"} /></section>
      <p><Do path={`/api/orders/${o.id}`} method="DELETE" confirm={`Delete order ${o.no}?`} then={`/app/principals/${b.p.id}/orders`}>Delete this order</Do></p>
    </>
  );
}
