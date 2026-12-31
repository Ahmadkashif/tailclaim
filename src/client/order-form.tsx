"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Order, Quote } from "@/engine/types";
import { Area, money, percent, plainMoney } from "./bits";
import { Field, Form } from "./form";
import { send } from "./send";

type Ship = { key: number; id?: string; date: string; invoice: string; amount: string; paid: string };
let next = 1;
export function OrderForm({ principalId, order: o, note = "", askPaid }: { principalId: string; order?: Order; note?: string; /** The agreement pays when the customer pays, so that day matters. */ askPaid: boolean }) {
  const router = useRouter(), [ships, setShips] = useState<Ship[]>(() => (o?.shipments ?? []).map((s) => ({ key: next++, id: s.id, date: s.date, invoice: s.invoice, amount: plainMoney(s.amount), paid: s.paidOn ?? "" })));
  const edit = (key: number, x: Partial<Ship>) => setShips(ships.map((s) => (s.key === key ? { ...s, ...x } : s)));
  return (
    <Form button={o ? "Save this order" : "Add this order"} action={async (v, f) => {
      const body = { no: v.no, customer: v.customer, product: v.product, placed_on: v.placed || null, amount: money(v.amount, "Order amount"), split: v.split ? percent(v.split, "Your part") : null, cancelled_on: v.cancelled || null, quote_no: v.quote || null, note: v.note ?? "", shipments: ships.map((s, i) => ({ id: s.id, shipped_on: s.date, invoice: s.invoice, amount: money(s.amount, `Shipment ${i + 1}`), paid_on: s.paid || null })) };
      if (o) { await send(`/api/orders/${o.id}`, body, "PATCH"); router.push(`/app/principals/${principalId}/orders`); router.refresh(); return; }
      await send(`/api/principals/${principalId}/orders`, body); f.reset(); setShips([]); router.refresh(); return `Order ${v.no} added.`;
    }}>
      <div className="fields">
        <Field label="Order or PO number" name="no" defaultValue={o?.no} maxLength={80} /><Field label="Customer" name="customer" defaultValue={o?.customer} maxLength={200} /><Field label="Product" name="product" defaultValue={o?.product} required={false} maxLength={200} />
        <Field label="Day it was placed" name="placed" type="date" defaultValue={o?.placed ?? ""} required={false} /><Field label="Order amount, $" name="amount" defaultValue={plainMoney(o?.amount)} inputMode="decimal" />
        <Field label="From quote number" name="quote" defaultValue={o?.quote ?? ""} required={false} maxLength={80} /><Field label="Your part of this one, %" name="split" defaultValue={o?.split ?? ""} required={false} inputMode="decimal" /><Field label="Day it was cancelled" name="cancelled" type="date" defaultValue={o?.cancelled ?? ""} required={false} />
      </div>
      <h3>Shipments</h3>
      {ships.length === 0 && <p>None yet. Add one for each invoice, with a minus for a return.</p>}
      {ships.map((s, i) => <div className="fields ship" key={s.key}><Field label="Shipped or invoiced on" type="date" value={s.date} onChange={(e) => edit(s.key, { date: e.target.value })} /><Field label="Invoice" value={s.invoice} onChange={(e) => edit(s.key, { invoice: e.target.value })} required={false} maxLength={80} /><Field label="Amount, $" value={s.amount} onChange={(e) => edit(s.key, { amount: e.target.value })} inputMode="decimal" />{(askPaid || s.paid) && <Field label="Customer paid on" type="date" value={s.paid} onChange={(e) => edit(s.key, { paid: e.target.value })} required={false} />}<button type="button" className="quiet" aria-label={`Remove shipment ${i + 1}`} onClick={() => setShips(ships.filter((x) => x.key !== s.key))}>Remove</button></div>)}
      <p><button type="button" className="quiet" onClick={() => setShips([...ships, { key: next++, date: "", invoice: "", amount: "", paid: "" }])}>Add a shipment</button></p>
      <Area label="Note" name="note" defaultValue={note} maxLength={1000} />
    </Form>
  );
}
export function QuoteForm({ principalId, quote: q }: { principalId: string; quote?: Quote }) {
  const router = useRouter();
  return (
    <Form button={q ? "Save this quote" : "Add this quote"} action={async (v, f) => {
      const body = { no: v.no, customer: v.customer, product: v.product, quoted_on: v.on, amount: money(v.amount, "Quote amount") };
      if (q) await send(`/api/quotes/${q.id}`, body, "PATCH"); else { await send(`/api/principals/${principalId}/quotes`, body); f.reset(); }
      router.refresh(); return q ? "Saved." : `Quote ${v.no} added.`;
    }}><div className="fields"><Field label="Quote number" name="no" defaultValue={q?.no} maxLength={80} /><Field label="Customer" name="customer" defaultValue={q?.customer} maxLength={200} /><Field label="Product" name="product" defaultValue={q?.product} required={false} maxLength={200} /><Field label="Day it was given" name="on" type="date" defaultValue={q?.date} /><Field label="Amount, $" name="amount" defaultValue={plainMoney(q?.amount)} inputMode="decimal" /></div></Form>
  );
}
