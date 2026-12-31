import type { Metadata } from "next";
import { Site } from "../site";
export const metadata: Metadata = { title: "Privacy", description: "What TailClaim keeps, why, and how to delete it." };
// DRAFT: needs a lawyer's review before launch. See STATUS.md.
export default function Page() {
  return <Site narrow><h1>Privacy</h1>
    <h2>What we keep</h2><p>Your account: name, email and a scrambled password. Your records: principals and their terms, orders, quotes, statements, decisions, payments and letters. A history of who changed what. If you write to us, your name, email and message.</p>
    <h2>Who sees it</h2><p>The people in your workspace. Statements are read on our own server and are not sent to another company. The software that reads pictures can send usage data to its maker, Microsoft. We switch that off. We do not sell data, we do not show it to principals or other agencies, and we do not train models on it.</p>
    <h2>Your customers&apos; names</h2><p>Orders show who buys from you and for how much. Your agreement may ask you to keep that private. TailClaim needs a name only to find the right rate, so a short code works as well.</p>
    <h2>Cookies</h2><p>We set cookies only to keep you signed in. There is no tracking.</p>
    <h2>Deleting</h2><p>You can delete a statement, a principal, a workspace or your account at any time. Sample workspaces are deleted after 24 hours. Backups may hold deleted records for a time.</p></Site>;
}
