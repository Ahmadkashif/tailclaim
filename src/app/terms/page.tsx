import type { Metadata } from "next";
import { Site } from "../site";
export const metadata: Metadata = { title: "Terms", description: "The terms for using TailClaim." };
// DRAFT: needs a lawyer's review before launch. See STATUS.md.
export default function Page() {
  return <Site narrow><h1>Terms</h1>
    <h2>The service</h2><p>TailClaim compares statements with your orders and the terms you enter. It can misread a page, so you check every statement before it counts. It does not give legal, tax or accounting advice.</p>
    <h2>Claims and letters</h2><p>You decide which orders to claim, whether a state&apos;s law fits, and whether to send a letter. You are responsible for what it says. Have a lawyer read it first.</p>
    <h2>State laws</h2><p>We show short summaries with the day we read them. Laws change, and a summary leaves things out. The state&apos;s own text decides.</p>
    <h2>Your records</h2><p>They stay yours. You confirm that you may add the files you upload.</p>
    <h2>Paying</h2><p>Plans are paid by the month and renew until you cancel. After you cancel you can still read and export your records. We never take a share of what you collect.</p>
    <h2>Fair use</h2><p>Do not share accounts, try to reach other workspaces, or put the service under needless load.</p>
    <h2>If something goes wrong</h2><p>We work to keep the service running and your records safe, but we cannot promise that it never fails. Keep your own statements and exports.</p></Site>;
}
