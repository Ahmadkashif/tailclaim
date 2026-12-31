import type { Metadata } from "next";
import Link from "next/link";
import { Do } from "@/client/account-forms";
import { RateCheck } from "@/client/rate-check";
import { Wall } from "@/client/wall";
import { Site } from "./site";

export const metadata: Metadata = { title: { absolute: "TailClaim: commission checks and claims for manufacturers' reps" }, description: "Check each commission statement against your own orders. When a principal ends the line, list every order still owed and ask for it in writing." };
export default function Home() {
  return (
    <Site wide>
      <section className="hero"><div>
        <div className="say"><h1><span>The line ended.</span> <span>Your commission didn&apos;t.</span></h1><div><p>Orders you won keep shipping after a principal lets you go. TailClaim lists each one you are still owed, and checks every statement until then.</p><div className="row"><Do path="/api/sample" then="/app">Try it with sample data</Do><Link className="button quiet" href="/sign-up">Create account</Link></div></div></div>
        <Wall />
      </div></section>

      <section className="room slip-room"><div><h2>Check a line of your last statement</h2><p>Type in one line. The usual faults are an old rate, a wrong split, or an order that is not there at all.</p></div><RateCheck /></section>

      <section className="room"><h2>What you do, month by month</h2>
        <ol className="months-list">
          <li><h3>While the line is yours</h3><p>Add the statement as it came: PDF, spreadsheet or photo. TailClaim matches each line to your orders and shows what is short, missing or paid at the wrong rate.</p></li>
          <li><h3>The day it ends</h3><p>Enter the date. Each open order is sorted by the words of your agreement: owed, not yet earned, left out, or yours to decide.</p></li>
          <li><h3>The weeks after</h3><p>Download a letter and a schedule for your lawyer to read. Record payments as they come, and see what is left.</p></li>
        </ol>
        <img className="picture" src="/shots/claim.webp" alt="A claim in TailClaim: orders on a planner with a red tape on the last day, the sum left to collect, and each order below" width={1280} height={860} loading="lazy" />
      </section>

      <section className="honest"><div className="room"><h2>It keeps you honest too</h2><ul>
        <li><b>Paid too much?</b> It says so, and takes it off the claim if you agree.</li>
        <li><b>The agreement is silent?</b> The order waits for you. It is never counted by itself.</li>
        <li><b>A penalty by law?</b> It is shown apart from what you are owed, with a link to the state&apos;s own text.</li></ul></div></section>

      <section className="room last"><h2>From $39 a month. Never a share of your commission.</h2><p>Free for 30 days, without a card. A line that already ended can be done in that time.</p><p className="row"><Link className="button" href="/sign-up">Create account</Link><Link href="/pricing">See the plans</Link></p></section>
    </Site>
  );
}
