import type { Metadata } from "next";
import Link from "next/link";
import { Site } from "../site";
export const metadata: Metadata = { title: "Help", description: "Statements that read badly, orders that don't match, splits, returns, tiers and payments after the end." };
const Q = ({ q, children }: { q: string; children: React.ReactNode }) => <details><summary>{q}</summary>{children}</details>;
export default function Page() {
  return <Site><div className="help"><h1>Help</h1><div>
    <h2>Statements</h2>
    <Q q="Which files can I add?"><p>PDF, Excel (.xlsx), CSV, and photos or scans as PNG, JPEG or WebP. An old .xls file must be saved as .xlsx first. A PDF from the principal reads better than a photo of the paper.</p></Q>
    <Q q="A column was read as the wrong thing"><p>Open the statement and choose &ldquo;Which column is which&rdquo;. Pick the right name above each column, and the lines are read again.</p></Q>
    <Q q="The lines don't come to the printed total"><p>Look for a line that was missed, or a figure that was misread. If the principal&apos;s own total is wrong, tick the box and save it as printed.</p></Q>
    <Q q="A line matches no order"><p>Most often the order is missing from your list, or its number is written another way. Correct either one and the match is tried again. If the line shows its sales, we still check the rate.</p></Q>
    <Q q="Can I try it without a statement?"><p>Yes. <a href="/sample-statement.pdf" download>Download our made-up statement</a> and add it. Its orders match nothing, so you can see what that looks like.</p></Q>
    <h2>Agreement and orders</h2>
    <Q q="Two rates fit the same sale"><p>The one that names both customer and product wins, then the one for the customer, then the one for the product, then the one for everything. Among two that name the same, the one that began last wins.</p><p>Two rates that name the same can&apos;t begin on the same day. If yours do, we judge no sale under them until you change one.</p></Q>
    <Q q="Two shipments of one order on the same day"><p>Nobody can tell which one the principal counted first. So we never ask for more than what is short whichever came first. If they come out right in one of the ways, or in total, we ask for nothing.</p></Q>
    <Q q="Is this the same customer?"><p>When a name on an order is close to one in your agreement that has its own rate, we ask you once. Until you answer, no rate is used and nothing is called right. You can change the answer on the Agreement page.</p></Q>
    <Q q="Commission was taken back"><p>Money that came in and was taken back again counts as not received. Is there a return? Enter it as a shipment with a minus amount, and the order is right again. If not, the order shows as short, and the message to your principal asks why.</p></Q>
    <Q q="Tiers"><p>Each part of one order&apos;s sales is paid at the rate of its tier. If your tiers count sales over a whole year, TailClaim can&apos;t follow them yet.</p></Q>
    <Q q="Shared commission"><p>Set your part in the agreement. One order can have its own part, which goes first.</p></Q>
    <Q q="Returns"><p>Enter the return as a shipment with a minus amount. The commission is taken off.</p></Q>
    <h2>After a line ends</h2>
    <Q q="Why does an order wait for my decision?"><p>Because the agreement does not clearly cover it, or because a date or rate is missing. The reason is under each order. Your name and the day are kept with the decision.</p></Q>
    <Q q="What does “Earned, not due yet” mean?"><p>The order has shipped, but its pay day under the agreement has not come. It is not owed yet and it is not asked for in the letter. It moves to “Owed now” by itself on that day.</p></Q>
    <Q q="A payment came after the end"><p>If a statement came with it, add the statement. If not, record the payment on the claim. Don&apos;t do both, or it counts twice.</p><p>A payment is not tied to an order. We set it first against what the state&apos;s law calls overdue, then against what has been due longest. The most the law may add is worked out only on what is still unpaid.</p></Q>
    <Q q="Can I change a letter?"><p>Until you enter the day you sent it. After that the words are kept as they were. You can always make a new one.</p></Q>
    <h2>Your team</h2>
    <Q q="Giving someone access"><p>Open Workspace and invite them by email. An owner manages people, the plan and deletion. A member can do the rest.</p></Q>
    <p>Still stuck? <Link href="/contact">Write to us</Link>.</p>
  </div></div></Site>;
}
