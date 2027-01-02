import type { Metadata } from "next";
import Link from "next/link";
import { Do } from "@/client/account-forms";
import { Act } from "@/client/bits";
import { Ask } from "@/client/names";
import { EndForm, MakeLetter, PaymentForm } from "@/client/end-forms";
import { Key, Planner, type Strip } from "@/client/planner";
import type { Group, Item } from "@/engine/claim";
import { addDays, later } from "@/engine/dates";
import { laws } from "@/engine/law";
import { lateWords } from "@/product/letters";
import { onPage } from "@/product/page";
import type { LetterRow } from "@/product/records";
import { today } from "@/server/zone";
import { nice, plural, usd } from "@/product/words";
export const metadata: Metadata = { title: "Claim" };

/** A sum with an order in it whose rate nobody knows yet is not a full sum. */
const part = (items: { unpaid: number; result: { earning: { rate: unknown } } }[]) => { const n = items.reduce((t, i) => t + i.unpaid, 0); return items.some((i) => i.result.earning.rate === null) ? (n ? `${usd(n)} and more` : "Not known yet") : usd(n); };
const HEAD: Record<Group, string> = { decide: "For you to decide", owed: "Owed now", due: "Earned, not due yet", later: "Covered, not yet earned", out: "Left out" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { ws, b } = await onPage(params), c = b.claim, p = b.p, at = `/api/principals/${p.id}`;
  if (!c) {
    const open = b.checked.results.filter((r) => r.earning.commission - r.paid > 0), sum = open.reduce((n, r) => n + r.earning.commission - r.paid, 0);
    return (
      <div className="split side"><section aria-labelledby="ended"><h2 id="ended">Has this line ended?</h2><p>Enter the last day. We list every order that is still owed, the ones that need your decision, and what your state&apos;s law says if we have read it.</p><EndForm id={p.id} /></section>
        <aside className="sheet"><h2>If it ended today</h2><p className="figure">{usd(sum)}</p><p>of commission on {plural(open.length, "entry", "entries")} is not paid yet. {b.terms.tail.orders === "silent" ? "Your agreement does not say what happens to it. That is worth settling while the line is still yours." : b.terms.tail.orders === "all" ? "Your agreement covers orders placed before the end, whenever they ship." : b.terms.tail.orders === "none" ? "Your agreement stops commission on what ships after the end." : `Your agreement covers what ships within ${b.terms.tail.shipDays} days.`}</p></aside></div>
    );
  }
  const law = c.law ? laws[c.law]! : null, end = p.ended_on!, letters = ws.data.list<LetterRow>("letter", { where: { principal_id: p.id }, desc: true }), who = new Map(b.decisions.filter((d) => d.kind === "claim").map((d) => [d.key, d]));
  const strips = c.items.filter((i) => i.result.earning.placed).sort((x, y) => x.result.earning.placed!.localeCompare(y.result.earning.placed!)).slice(0, 14).map((i): Strip => { const e = i.result.earning; return { id: e.id, name: `${e.orderNo}, ${e.customer}`, from: e.placed!, to: e.shipped, amount: i.result.earning.rate === null ? null : i.unpaid, group: i.group }; });
  const dates = [end, ...strips.flatMap((s) => [s.from, s.to ?? s.from])].sort(), first = `${addDays(dates[0]!, -5).slice(0, 7)}-01`, last = later(addDays(dates.at(-1)!, 21), addDays(end, 45)), words = law && lateWords(law, c);
  const Rows = ({ items, group }: { items: Item[]; group: Group }) => <ul className={`claim ${group}`}>{items.map((i) => { const e = i.result.earning, d = who.get(e.id), it = { kind: "claim", key: e.id }; return (
    <li key={e.id}><div><h4><Link href={`/app/principals/${p.id}/orders/${e.orderId}`}>Order {e.orderNo}</Link>, {e.customer}</h4><p>{i.why}{i.chosen && d ? ` ${d.choice === "in" ? "Counted" : "Left out"} by ${d.by_name}, ${nice(d.updated_at)}.` : ""}</p>
      <p className="dates">Ordered {nice(e.placed) || "on no known day"}. {e.shipped ? `Shipped ${nice(e.shipped)}.` : "Not shipped yet."}{i.due && ` Due ${nice(i.due)} under the agreement.`}{i.lawBy && ` ${law!.name} asks for it by ${nice(i.lawBy)}.`}{(group === "owed" || group === "due") && i.unpaid > i.left && (i.left ? ` Payments since the end cover ${usd(i.unpaid - i.left)} of it.` : " Payments since the end cover it.")}</p>
      <p className="row">{i.chosen ? <Act quiet path={`${at}/decisions`} body={{ ...it, choice: null }} of={`order ${e.orderNo}`}>Undo</Act> : group === "decide" ? <>{e.rate && <Act path={`${at}/decisions`} body={{ ...it, choice: "in" }} of={`order ${e.orderNo}`}>{i.unpaid < 0 ? "Take it off the claim" : "Count it"}</Act>}<Act quiet path={`${at}/decisions`} body={{ ...it, choice: "out" }} of={`order ${e.orderNo}`}>Leave it out</Act></> : group === "out" ? e.rate && <Act quiet path={`${at}/decisions`} body={{ ...it, choice: "in" }} of={`order ${e.orderNo}`}>Count it anyway</Act> : <Act quiet path={`${at}/decisions`} body={{ ...it, choice: "out" }} of={`order ${e.orderNo}`}>Leave it out</Act>}</p></div><b className="n">{e.rate ? usd(i.unpaid) : "Not known yet"}</b></li>); })}</ul>;
  return (
    <>
      <div className="claim-top"><div><p className="as-label">Left to collect</p><p className="figure">{usd(b.left)}</p></div><dl><div><dt>Owed now</dt><dd>{usd(c.owed)}</dd></div><div><dt>Received since the end</dt><dd>{usd(b.received)}</dd></div>{c.notDue > 0 && <div><dt>Earned, not due yet</dt><dd>{usd(c.notDue)}</dd></div>}<div><dt>Covered, not yet earned</dt><dd>{usd(c.later)}</dd></div><div><dt>Waits for your decision</dt><dd>{part(c.items.filter((i) => i.group === "decide"))}</dd></div></dl></div>
      {b.back.length > 0 && <p className="note">{usd(b.backSum)} of commission was taken back on {b.back.length === 1 ? "a line that fits" : `${b.back.length} lines that fit`} no order, so it is not in the sums here. <Link href={`/app/principals/${p.id}`}>See the lines</Link></p>}
      <Ask id={p.id} names={b.names} />
      {b.received > c.owed + c.notDue && <p className="note">You received {usd(b.received - c.owed - c.notDue)} more than what is counted as owed. Check the payments, or orders you left out.</p>}
      {strips.length > 0 && <Planner label="Unpaid orders beside the day the line ended" strips={strips} end={end} first={first} last={last}><Key groups={(["owed", "due", "later", "decide", "out"] as const).filter((g) => strips.some((s) => s.group === g))} />{c.items.length > strips.length && <p><small>The first {strips.length} of {c.items.length} entries. All are listed below.</small></p>}</Planner>}
      <div className="split side">
        <div>
          {!c.items.length && <section className="empty"><h2>{b.back.length ? "No order is left unpaid, but money was taken back" : "Every order is paid"}</h2><p>{b.back.length ? "Find out what it was for before you call this line settled." : "Nothing is left unpaid on the orders you entered. Check that all of them are here."}</p></section>}
          {(["decide", "owed", "due", "later", "out"] as const).map((g) => { const items = c.items.filter((i) => i.group === g); return items.length > 0 && <section key={g} aria-labelledby={g}><h3 id={g} className={`group ${g}`}><i className={g} />{HEAD[g]}<span>{part(items)}</span></h3><Rows items={items} group={g} /></section>; })}
          {c.quotes.length > 0 && <section aria-labelledby="open"><h3 id="open" className="group">Quotes still open</h3><ul className="claim">{c.quotes.map(({ quote: q, until }) => <li key={q.id}><div><h4>Quote {q.no}, {q.customer}</h4><p>{until ? `Counts if it becomes an order by ${nice(until)}. Ask before then.` : "Your agreement does not mention quotes. If it becomes an order, you decide."}</p></div><b className="n">{usd(q.amount)}</b></li>)}</ul></section>}
        </div>
        <div>
          <section className="sheet" aria-labelledby="letter"><h2 id="letter">Ask for it in writing</h2>{b.left > 0 ? <MakeLetter id={p.id} agency={ws.sample ? "Fairlane Rep Group (sample)" : ws.name} signer={ws.sample ? "Sam Sample" : ws.user.name} /> : <p>{c.decide ? "Decide the orders that wait for you first." : c.notDue > 0 ? "Nothing is owed before its day. Ask when the next payment is due." : b.back.length ? "No order is open. Ask what was taken back." : "Nothing is owed now."}</p>}
            {letters.length > 0 && <ul className="plain-list">{letters.map((l) => <li key={l.id}><Link href={`/app/letters/${l.id}`}>Letter of {nice(l.dated)}</Link><small>{usd(l.owed)}. {l.answered_on ? `Answered ${nice(l.answered_on)}` : l.sent_on ? `Sent ${nice(l.sent_on)}, no answer yet` : "Not sent yet"}.</small></li>)}</ul>}</section>
          <section className="sheet" aria-labelledby="money"><h2 id="money">Payments since the end</h2>{b.payments.length > 0 ? <ul className="plain-list">{b.payments.map((x) => <li key={x.id}><b>{usd(x.amount)}</b> on {nice(x.received_on)}<small>{x.note}</small><Do path={`/api/payments/${x.id}`} method="DELETE" confirm={`Remove the payment of ${usd(x.amount)}?`}>Remove</Do></li>)}</ul> : <p>None yet. If a payment comes with a statement, add the statement instead, so it is not counted twice.</p>}{b.received > 0 && <p><small>We set payments {law ? "first against what the law calls overdue, then " : ""}against what has been due longest. That is our rule, not the law&apos;s. If the principal named the orders it paid for, tell your lawyer.</small></p>}<details><summary>Record a payment</summary><PaymentForm id={p.id} /></details></section>
          <section className="sheet" aria-labelledby="law"><h2 id="law">{law ? `What ${law.name}'s law says` : "The law"}</h2>
            {law ? <>{words && <p className="note">For what is overdue, a court may allow {words}. This is not part of the sums above.</p>}{c.paidLate > 0 && <p>{usd(c.paidLate)} came in after the law&apos;s day{words ? "" : ", and nothing is overdue now"}.</p>}<p>{law.paidLate}</p><ul>{law.says.map((x) => <li key={x}>{x}</li>)}</ul><p><b>Keep in mind.</b> {law.mind.join(" ")}</p><p><small>{law.law}, read on the state&apos;s website on {nice(law.opened)}. {p.law_by} said that it fits. {law.links.map((l, i) => <span key={l.url}>{i > 0 && ", "}<a href={l.url} rel="noreferrer">{l.label}</a></span>)}</small></p></> : <p>No state&apos;s law is used in this claim. It rests on your agreement alone. {p.law_state ? `${laws[p.law_state]?.name}'s law is used once you say that all its conditions are true.` : "We have read the laws of Arizona, Kansas, Maryland, Minnesota and South Carolina. Other states may have one too: ask a lawyer."}</p>}</section>
          <details className="sheet"><summary>Change the end of the line</summary><EndForm id={p.id} end={p} /><p><Do path={`${at}/end`} method="DELETE" confirm="Open this line again? Letters and payments stay.">It has not ended</Do></p></details>
        </div>
      </div>
    </>
  );
}
