import type { Metadata } from "next";
import Link from "next/link";
import { Site } from "../site";
export const metadata: Metadata = { title: "How it works", description: "The agreement, your orders, each statement, and the claim when a line ends. Step by step, with real screens." };
const Step = ({ n, title, shot, alt, children }: { n: number; title: string; shot: string; alt: string; children: React.ReactNode }) => <li><div><h2>{n}. {title}</h2>{children}</div><img className="picture" src={`/shots/${shot}.webp`} alt={alt} width={1280} height={860} loading={n > 1 ? "lazy" : undefined} /></li>;
export default function Page() {
  return <Site><h1>From the agreement to the last payment</h1><p className="lead">You need three things for each principal: the agreement, your orders and its statements.</p>
    <ol className="walk">
      <Step n={1} title="Enter what the agreement says" shot="agreement" alt="The agreement form with rates and the agreement's own words beside them"><p>Rates by customer, product or date, tiers, your part when a commission is shared, when it is earned, and when it is paid. Then the part that matters most later: what happens to orders after the end.</p><p>Copy the exact words beside each answer. They go into the letter.</p></Step>
      <Step n={2} title="Add your orders" shot="orders" alt="A list of orders with customer, dates and amounts"><p>Paste them from Excel or add a file. Say which column is which, once. Adding the same list again fills in new shipments and doubles nothing.</p></Step>
      <Step n={3} title="Add the statement as it came" shot="check" alt="The screen where the lines that were read from a statement are checked"><p>PDF, spreadsheet, scan or photo. You see what we read and correct it before it counts. If the lines don&apos;t come to the printed total, we say so.</p></Step>
      <Step n={4} title="Ask for what is short" shot="short" alt="Two orders that are short, with a message to the principal ready to copy"><p>Each amount opens the sum behind it: sales, rate, your part, what was paid. Copy the message, send it, and mark what you asked about.</p></Step>
      <Step n={5} title="If the line ends, make the claim" shot="claim" alt="The claim with a planner of open orders and the sums"><p>Enter the last day. Orders the agreement does not clearly cover wait for your decision, with your name beside it. For five states we also show the deadline in the law.</p></Step>
      <Step n={6} title="Send it, and keep count" shot="letter" alt="A finished letter beside the files to download and the dates it was sent and answered"><p>The letter and schedule agree to the cent. Every page is marked as a draft for a lawyer. Payments bring the sum down until nothing is left.</p></Step>
    </ol>
    <section className="sheet"><h2>What it does not do</h2><ul><li>It does not read the agreement for you, or decide what unclear words mean.</li><li>It does not send anything to your principal. You do.</li><li>It is not a lawyer, and it does not say whether to sue.</li><li>It is not for employees on commission. Other laws cover them.</li></ul><p className="row"><Link className="button" href="/sign-up">Create account</Link><Link href="/method">How well it reads statements</Link></p></section>
  </Site>;
}
