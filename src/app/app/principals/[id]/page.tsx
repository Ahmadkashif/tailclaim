import type { Metadata } from "next";
import Link from "next/link";
import { Ask } from "@/client/names";
import { Act, Copy } from "@/client/bits";
import type { Result } from "@/engine/check";
import type { Terms } from "@/engine/types";
import { askText } from "@/product/letters";
import { onPage } from "@/product/page";
import { nice, pct, plural, usd } from "@/product/words";

export const metadata: Metadata = { title: "Short or missing" };
const SAID: Record<string, string> = { asked: "Asked", settled: "Settled", dropped: "Let go" };

/** The sum behind one amount. */
function Sum({ r, terms }: { r: Result; terms: Terms }) {
  const e = r.earning, rate = e.rate;
  return (
    <dl className="working">
      <div><dt>Sales{e.invoice ? ` on invoice ${e.invoice}` : ""}</dt><dd>{usd(e.sales)}</dd></div>
      <div><dt>Rate{rate?.customer ? ` for ${rate.customer}` : ""}{rate?.product ? `${rate.customer ? "," : ""} for ${rate.product}` : ""}{!rate?.customer && !rate?.product && rate ? " for everything" : ""}</dt><dd>{!rate ? (e.near || e.clash.length ? "not clear" : "none") : rate.tiers?.length ? rate.tiers.map((t) => `${pct(t.pct)}${t.upTo === null ? " above" : ` to ${usd(t.upTo)}`}`).join(", ") : pct(rate.pct ?? 0)}</dd></div>
      {e.split !== 100 && <div><dt>Your part</dt><dd>{pct(e.split)}</dd></div>}
      <div><dt>Commission by the agreement</dt><dd>{usd(e.commission)}</dd></div>
      <div><dt>{r.lines.length > 1 ? `Paid, on ${r.lines.length} lines` : "Paid"}</dt><dd>{usd(r.paid)}</dd></div>
      <div className="last"><dt>{r.short < 0 ? "Paid too much" : "Short"}</dt><dd>{usd(Math.abs(e.commission - r.paid))}</dd></div>
      {e.earned && <p>Earned {nice(e.earned)}{e.due ? `, due ${nice(e.due)}` : terms.pays ? "" : ". The agreement names no day for payment"}.</p>}
    </dl>
  );
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { ws, b } = await onPage(params), at = `/api/principals/${b.p.id}/decisions`, by = (s: string) => b.checked.results.filter((r) => r.state === s);
  if (!b.orders.length || !b.through) return (
    <section className="empty"><h2>{b.orders.length ? "Now add a statement" : "Add your orders first"}</h2><p>{b.orders.length ? "We compare each line with your orders and the agreement, and show here what is short." : "A statement can only be checked against what you sold. Paste your orders from Excel, or add a file."}</p><p><Link className="button" href={`/app/principals/${b.p.id}/${b.orders.length ? "statements" : "orders"}`}>{b.orders.length ? "Add a statement" : "Add orders"}</Link></p></section>
  );
  const open = new Set(b.open), faults = [...by("missing"), ...by("short")].sort((x, y) => Number(open.has(y)) - Number(open.has(x)) || y.short - x.short), over = by("over"), noRate = by("no-rate"), loose = b.checked.loose, right = by("right"), wait = [...by("not-due"), ...by("waiting")];
  const Row = ({ r, children }: { r: Result; children?: React.ReactNode }) => { const e = r.earning, d = b.said.get(e.id); return (
    <li className={open.has(r) ? "open" : undefined}><details><summary><span className="what"><b>{r.state === "missing" ? "Missing" : r.state === "short" ? "Short" : r.state === "over" ? "Paid too much" : r.state === "no-rate" ? (e.near || e.clash.length ? "Rate not clear" : "No rate") : "Right"}</b> <span>Order {e.orderNo}, {e.customer}</span></span><b className="n">{r.state === "no-rate" ? "Not known yet" : usd(Math.abs(r.state === "right" ? r.paid : r.short))}</b></summary><Sum r={r} terms={b.terms} /></details>
      {r.why.length > 0 && <p>{r.why.join(" ")}</p>}
      {d && <p className="said">{SAID[d.choice]} by {d.by_name}, {nice(d.updated_at)}.{d.note && ` ${d.note}`}</p>}{children}</li>); };
  return (
    <>
      <div className="split side">
        <section aria-labelledby="short"><h2 id="short">{b.open.length ? `${usd(b.openShort)} short on ${plural(b.open.length, "order")}` : b.back.length ? `${usd(b.backSum)} was taken back, and no order explains it` : b.noRate || b.looseShort ? "Nothing is short so far, but not everything is settled" : "Nothing is short"}</h2>
          <p>Statements checked through {nice(b.through)}.{!b.open.length && right.length > 0 && ` ${plural(right.length, "payment")} came out right to the cent.`}{b.open.length > 0 && b.back.length > 0 && ` Another ${usd(b.backSum)} was taken back, and no order explains it.`}{b.noRate > 0 && ` ${plural(b.noRate, "order")} can't be checked yet.`}</p>
          <Ask id={b.p.id} names={b.names} />
          {faults.length > 0 && <ul className="faults">{faults.map((r) => { const d = b.said.get(r.earning.id), it = { kind: "short", key: r.earning.id }, no = `order ${r.earning.orderNo}`; return <Row key={r.earning.id} r={r}><p className="row">{d ? <>{d.choice === "asked" && <Act path={at} body={{ ...it, choice: "settled", note: d.note }} of={no}>Settled</Act>}<Act quiet path={at} body={{ ...it, choice: null }} of={no}>Undo</Act></> : <><Act path={at} body={{ ...it, choice: "asked" }} of={no}>I asked about it</Act><Act quiet path={at} body={{ ...it, choice: "settled" }} of={no}>Settled</Act><Act quiet path={at} body={{ ...it, choice: "dropped" }} of={no}>Let it go</Act></>}</p></Row>; })}</ul>}
        </section>
        {(b.open.length > 0 || b.back.length > 0) && <aside className="sheet"><h2>Ask for it</h2><p>Paste this into an email to {b.p.contact || b.p.name}.</p><textarea className="ask" readOnly rows={14} aria-label="Message about what is short" defaultValue={askText(b, ws.name)} key={askText(b, ws.name)} /><p><Copy text={askText(b, ws.name)}>Copy the message</Copy></p></aside>}
      </div>
      {loose.length > 0 && <section className="sheet" aria-labelledby="loose"><h2 id="loose">Lines that match no order</h2><p>An order may be missing from your list, or its number is written another way. Where the line shows its sales, we still check its rate.</p>
        <div className="scroll" tabIndex={0} role="region" aria-label="Lines that match no order"><table className="stack"><thead><tr><th scope="col">Line</th><th scope="col">What we see</th><th scope="col" className="n">Commission</th></tr></thead><tbody>{loose.map(({ line: l, why, near, near_name, said, alone: a }) => <tr key={l.id}><th scope="row"><Link href={`/app/statements/${b.from.get(l.id)}`}>{l.order || l.invoice || l.customer || "No number"}</Link><small>{l.customer}, {nice(l.date)}</small></th><td data-label="What we see">{why === "same line twice" ? "The same line was paid before. They may take it back." : why === "twice, then back" ? `Order ${b.checked.results.find((r) => r.earning.id === near[0])?.earning.orderNo} was paid twice, and one payment was taken back. Nothing is lost.` : why === "taken back" ? `Commission was taken back. Ask what for.${near.length ? ` Order ${b.checked.results.find((r) => r.earning.id === near[0])?.earning.orderNo} has the same customer and was paid this amount. If it is that order, put its number on the line.` : ""}` : near.length ? `It may be order ${b.checked.results.find((r) => r.earning.id === near[0])?.earning.orderNo}, which has the same customer and amount.` : "No order with this number."}{a && (a.short > 0 ? ` At the agreement's ${pct(a.pct)} it would be ${usd(a.want)}, so it looks ${usd(a.short)} short.` : a.short === 0 ? ` The rate is right, ${pct(a.pct)}.` : ` It pays more than the agreement's ${pct(a.pct)}.`)}{near_name && ` "${near_name.name}" looks like "${near_name.as}" in the agreement, so its rate is not checked yet.`}{why === "taken back" && <span className="row">{said ? <>{SAID[said.choice]} by {said.by_name}, {nice(said.updated_at)}. <Act quiet path={at} body={{ kind: "short", key: l.id, choice: null }} of={`the line of ${usd(l.commission)}`}>Undo</Act></> : <><Act path={at} body={{ kind: "short", key: l.id, choice: "asked" }} of={`the line of ${usd(l.commission)}`}>I asked about it</Act><Act quiet path={at} body={{ kind: "short", key: l.id, choice: "settled" }} of={`the line of ${usd(l.commission)}`}>It is explained</Act></>}</span>}</td><td className="n" data-label="Commission">{usd(l.commission)}</td></tr>)}</tbody></table></div></section>}
      {(over.length > 0 || noRate.length > 0) && <section aria-labelledby="odd"><h2 id="odd">Look at these too</h2><ul className="faults">{[...over, ...noRate].map((r) => <Row key={r.earning.id} r={r}>{r.state === "no-rate" && !r.earning.near && <p><Link href={`/app/principals/${b.p.id}/agreement`}>{r.earning.clash.length ? "Settle the rates in the agreement" : "Add a rate to the agreement"}</Link></p>}</Row>)}</ul></section>}
      {wait.length > 0 && <details className="sheet"><summary>{plural(wait.length, "payment")} not due yet, {usd(wait.reduce((n, r) => n + r.earning.commission, 0))}</summary><table className="stack"><thead><tr><th scope="col">Order</th><th scope="col">Where it stands</th><th scope="col" className="n">Commission</th></tr></thead><tbody>{wait.map((r) => <tr key={r.earning.id}><th scope="row">{r.earning.orderNo}<small>{r.earning.customer}</small></th><td data-label="Where it stands">{r.state === "not-due" && r.earning.due ? `Due ${nice(r.earning.due)}.` : r.why.join(" ")}</td><td className="n" data-label="Commission">{usd(r.earning.commission)}</td></tr>)}</tbody></table></details>}
      {right.length > 0 && <details className="sheet"><summary>{plural(right.length, "payment")} right to the cent, {usd(right.reduce((n, r) => n + r.paid, 0))}</summary><ul className="faults">{right.map((r) => <Row key={r.earning.id} r={r} />)}</ul></details>}
    </>
  );
}
