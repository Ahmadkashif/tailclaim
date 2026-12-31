"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Rate, Terms } from "@/engine/types";
import type { Words } from "@/product/records";
import { Area, money, percent, Pick, plainMoney } from "./bits";
import { Field, Form } from "./form";
import { send } from "./send";

type Step = { key: number; upTo: string; pct: string };
type Row = { key: number; customer: string; product: string; from: string; to: string; pct: string; steps: Step[] | null; more: boolean };
let next = 1;
const rowOf = (r: Rate): Row => ({ key: next++, customer: r.customer ?? "", product: r.product ?? "", from: r.from ?? "", to: r.to ?? "", pct: r.pct === undefined ? "" : String(r.pct), steps: r.tiers?.length ? r.tiers.map((t) => ({ key: next++, upTo: plainMoney(t.upTo), pct: String(t.pct) })) : null, more: !!(r.from || r.to || r.tiers?.length) });
const START: Terms = { rates: [], split: 100, earned: "shipped", pays: { days: 30, from: "month-end" }, tail: { orders: "silent" } };

export function PrincipalForm({ id, name = "", address = "", contact = "", agreed = "", terms = START, words = {} }: { id?: string; name?: string; address?: string; contact?: string; agreed?: string; terms?: Terms; words?: Words }) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(() => (terms.rates.length ? terms.rates.map(rowOf) : [rowOf({})]));
  const [earned, setEarned] = useState<string>(terms.earned), [pays, setPays] = useState(terms.pays ? "yes" : "no"), [from, setFrom] = useState<string>(terms.pays?.from ?? "month-end"), [tail, setTail] = useState<string>(terms.tail.orders);
  const edit = (key: number, x: Partial<Row>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...x } : r)));
  const step = (r: Row, key: number, x: Partial<Step>) => edit(r.key, { steps: r.steps!.map((s) => (s.key === key ? { ...s, ...x } : s)) });
  return (
    <Form className="terms" button={id ? "Save the agreement" : "Add this principal"} action={async (v) => {
      const rates = rows.map((r, i): Rate => {
        const what = `Rate ${i + 1}`, base = { ...(r.customer.trim() && { customer: r.customer.trim() }), ...(r.product.trim() && { product: r.product.trim() }), ...(r.from && { from: r.from }), ...(r.to && { to: r.to }) };
        return r.steps ? { ...base, tiers: r.steps.map((s, n, all) => ({ upTo: n === all.length - 1 ? null : money(s.upTo, `${what}, step ${n + 1}`), pct: percent(s.pct, `${what}, step ${n + 1}`) })) } : { ...base, pct: percent(r.pct, what) };
      });
      const whole = (s: string | undefined, what: string) => { if (!/^\d{1,4}$/.test((s ?? "").trim())) throw new Error(`${what}: give a whole number of days.`); return Number(s); };
      const body = {
        name: v.name, address: v.address, contact: v.contact, agreement_date: v.agreed || null,
        terms: { rates, split: percent(v.split, "Your part"), earned, pays: pays === "yes" ? { days: whole(v.days, "Days to pay"), from } : null, tail: { orders: tail, ...(tail === "shipped-within" && { shipDays: whole(v.shipDays, "Days to ship") }), ...(v.quoteDays?.trim() && { quoteDays: whole(v.quoteDays, "Days for quotes") }) } },
        words: Object.fromEntries((["rates", "split", "earned", "pays", "tail", "quotes"] as const).map((k) => [k, v[`w-${k}`] ?? ""]).filter(([, w]) => w)),
      };
      if (id) { await send(`/api/principals/${id}`, body, "PATCH"); router.refresh(); return "Saved. Every sum was worked out again."; }
      const { principal } = await send<{ principal: { id: string } }>("/api/principals", body);
      router.push(`/app/principals/${principal.id}/orders`);
    }}>
      <fieldset><legend>The company</legend>
        <div className="fields">
          <Field label="Name of the principal" name="name" defaultValue={name} maxLength={160} />
          <Field label="Person you deal with" name="contact" defaultValue={contact} maxLength={160} required={false} />
          <Field label="Date of the agreement" name="agreed" type="date" defaultValue={agreed} required={false} />
        </div>
        <Area label="Address, for letters" name="address" defaultValue={address} maxLength={400} />
      </fieldset>
      <fieldset><legend>Rates</legend>
        <p>One rate for everything is enough if that is what you agreed. Add more for a customer or product with its own rate. The rate that names the most is used.</p>
        <ol className="rates">{rows.map((r, i) => (
          <li key={r.key}>
            <div className="rate">
              <Field label="Customer" value={r.customer} onChange={(e) => edit(r.key, { customer: e.target.value })} required={false} placeholder="All customers" maxLength={200} />
              <Field label="Product" value={r.product} onChange={(e) => edit(r.key, { product: e.target.value })} required={false} placeholder="All products" maxLength={200} />
              {r.steps === null && <Field label="Rate, %" value={r.pct} onChange={(e) => edit(r.key, { pct: e.target.value })} inputMode="decimal" />}
              {rows.length > 1 && <button type="button" className="quiet" aria-label={`Remove rate ${i + 1}`} onClick={() => setRows(rows.filter((x) => x.key !== r.key))}>Remove</button>}
            </div>
            {r.more ? <div className="rate-more">
              <div className="fields"><Field label="For orders from" type="date" value={r.from} onChange={(e) => edit(r.key, { from: e.target.value })} required={false} /><Field label="Until" type="date" value={r.to} onChange={(e) => edit(r.key, { to: e.target.value })} required={false} /></div>
              {r.steps ? <>
                <p>Steps are filled by each order&apos;s own total, from the bottom up.</p>
                {r.steps.map((s, n, all) => <div className="rate" key={s.key}>{n === all.length - 1 ? <p className="rest">Everything above</p> : <Field label="Up to, $" value={s.upTo} onChange={(e) => step(r, s.key, { upTo: e.target.value })} inputMode="decimal" />}<Field label="Rate, %" value={s.pct} onChange={(e) => step(r, s.key, { pct: e.target.value })} inputMode="decimal" />{all.length > 2 && n < all.length - 1 && <button type="button" className="quiet" aria-label={`Remove step ${n + 1}`} onClick={() => edit(r.key, { steps: all.filter((x) => x.key !== s.key) })}>Remove</button>}</div>)}
                <p className="row"><button type="button" className="quiet" onClick={() => edit(r.key, { steps: [...r.steps!.slice(0, -1), { key: next++, upTo: "", pct: "" }, r.steps!.at(-1)!] })}>Add a step</button><button type="button" className="quiet" onClick={() => edit(r.key, { steps: null })}>Use one rate instead</button></p>
              </> : <p><button type="button" className="quiet" onClick={() => edit(r.key, { steps: [{ key: next++, upTo: "", pct: r.pct }, { key: next++, upTo: "", pct: "" }] })}>The rate changes with the size of the order</button></p>}
            </div> : <p><button type="button" className="plain" onClick={() => edit(r.key, { more: true })}>Dates or steps for this rate</button></p>}
          </li>))}</ol>
        <p><button type="button" className="quiet" onClick={() => setRows([...rows, rowOf({})])}>Add another rate</button></p>
        <div className="fields"><Field label="Your part when commission is shared, %" name="split" defaultValue={String(terms.split)} inputMode="decimal" hint="100 if you don't share it. An order can have its own." /></div>
        <Own name="rates" words={words} /><Own name="split" words={words} label="What the agreement says about sharing" />
      </fieldset>
      <fieldset><legend>When you are paid</legend>
        <div className="fields">
          <Pick label="Commission is earned when" value={earned} set={setEarned}><option value="shipped">the goods ship or are invoiced</option><option value="paid">the customer pays the principal</option><option value="booked">the order is accepted</option></Pick>
          <Pick label="Does it say when they pay you?" value={pays} set={setPays}><option value="yes">Yes</option><option value="no">No</option></Pick>
          {pays === "yes" && <><Field label="Days to pay you" name="days" defaultValue={String(terms.pays?.days ?? 30)} inputMode="numeric" /><Pick label="Counted from" value={from} set={setFrom}><option value="month-end">the end of that month</option><option value="day">the day it was earned</option></Pick></>}
        </div>
        <Own name="earned" words={words} /><Own name="pays" words={words} label="What it says about the day of payment" />
      </fieldset>
      <fieldset><legend>If the line ends</legend>
        <div className="fields">
          <Pick label="Orders placed before the end" value={tail} set={setTail}><option value="silent">The agreement does not say</option><option value="all">are paid, whenever they ship</option><option value="shipped-within">are paid if they ship within some days</option><option value="none">are not paid if they ship after it</option></Pick>
          {tail === "shipped-within" && <Field label="They must ship within, days" name="shipDays" defaultValue={String(terms.tail.shipDays ?? 90)} inputMode="numeric" />}
          <Field label="Quotes that become orders within, days" name="quoteDays" defaultValue={terms.tail.quoteDays === undefined ? "" : String(terms.tail.quoteDays)} inputMode="numeric" required={false} hint="Leave it empty if the agreement does not mention quotes." />
        </div>
        <Own name="tail" words={words} /><Own name="quotes" words={words} label="What it says about quotes" />
      </fieldset>
    </Form>
  );
}
const Own = ({ name, words, label = "The agreement's own words" }: { name: keyof Words; words: Words; label?: string }) => <Area label={`${label} (copy the sentence)`} name={`w-${name}`} defaultValue={words[name] ?? ""} maxLength={2000} />;
