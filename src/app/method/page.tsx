import type { Metadata } from "next";
import Link from "next/link";
import { Site } from "../site";
export const metadata: Metadata = { title: "How well it reads", description: "What we tested, what came out right, what went wrong, and what has not been tried." };
const Bar = ({ name, n, of }: { name: string; n: number; of: number }) => <tr><th scope="row">{name}</th><td className="n">{n.toLocaleString("en-US")} of {of.toLocaleString("en-US")}</td><td aria-hidden="true"><i style={{ width: `${(n / of) * 100}%` }} /></td></tr>;
export default function Page() {
  return <Site><h1>How well it reads, and where it fails</h1><p className="lead">We tested on statements we made up. We have not tried a real one yet, and real ones will be harder. So you always check the lines before they count.</p>
    <section className="scores"><h2>New layouts, sales and commission right</h2><p>Six layouts the reader had never seen, 100 pages of each. Each was scored once, before we used it to improve the reader. The simple way trusts the heading above each column.</p>
      <table><thead className="hide"><tr><th scope="col">Way</th><th scope="col">Lines right</th><th /></tr></thead><tbody><Bar name="TailClaim" n={6288} of={6288} /><Bar name="Simple way" n={3115} of={6288} /></tbody></table>
      <h2>The same pages, everything on the line right</h2><p>Order, invoice, customer, date, sales, rate and commission. Here it did much worse. On three layouts it did not know a heading such as &ldquo;Ticket&rdquo; or &ldquo;Ship Dt&rdquo;. It knows them now, and your principal may use another.</p>
      <table><thead className="hide"><tr><th scope="col">Way</th><th scope="col">Lines right</th><th /></tr></thead><tbody><Bar name="TailClaim" n={3125} of={6288} /><Bar name="Simple way" n={2029} of={6288} /></tbody></table></section>
    <div className="split even">
      <section><h2>Why the money comes out right</h2><p>On most statements, sales times rate is the commission. TailClaim tries the columns until that works out on the rows. If a statement prints no rate, it can&apos;t prove the columns, and it asks you to look at each one.</p></section>
      <section><h2>Photos and scans</h2><p>We turned 54 pages into tilted, uneven, slightly blurred pictures. Sales and commission were right on all 530 lines. No picture came from a real camera. A crease or a shadow will make it harder, so lay the page flat in good light.</p></section>
      <section><h2>What it leaves to you</h2><p>It never guesses what the agreement means. An order the agreement does not clearly cover waits for your decision, and your name is kept beside it.</p></section>
      <section><h2>No outside service</h2><p>Pages are read by a small open program on our own server. If yours reads badly, <Link href="/contact">tell us its headings</Link>.</p></section>
    </div></Site>;
}
