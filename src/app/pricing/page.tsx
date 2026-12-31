import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
import { Site } from "../site";
export const metadata: Metadata = { title: "Pricing", description: "From $39 a month after a 30 day free trial. Never a share of what you collect." };
const n = (x: number) => x.toLocaleString("en-US"), t = product.trial.limits;
const rows: [string, (l: Record<string, number>) => string][] = [["Principals", (l) => n(l.principals!)], ["Orders", (l) => n(l.orders!)], ["People with access", (l) => n(l.members!)], ["Files", (l) => (l.storageMb! >= 1000 ? `${l.storageMb! / 1000} GB` : `${l.storageMb} MB`)]];
export default function Page() {
  return <Site><h1>One price a month. What you collect is yours.</h1><p className="lead">Every plan does everything. They differ in size.</p>
    <div className="scroll" tabIndex={0} role="region" aria-label="Plans"><table className="plans"><thead><tr><td /><th scope="col">Free trial<b>$0</b><small>{product.trialDays} days, no card</small></th>{product.plans.map((p) => <th scope="col" key={p.id}>{p.name}<b>${p.monthly}</b><small>a month</small></th>)}</tr></thead>
      <tbody>{rows.map(([name, f]) => <tr key={name}><th scope="row">{name}</th>{[t, ...product.plans.map((p) => p.limits)].map((l, i) => <td key={i}>{f(l)}</td>)}</tr>)}</tbody></table></div>
    <p><Link className="button" href="/sign-up">Start the free trial</Link></p>
    <div className="split even"><section><h2>When the trial ends</h2><p>You can still read, download and delete everything. You need a plan to add or change records.</p></section><section><h2>Only one line that ended?</h2><p>Use the trial. If the claim takes longer than {product.trialDays} days, pay for the months you need and stop.</p></section></div></Site>;
}
