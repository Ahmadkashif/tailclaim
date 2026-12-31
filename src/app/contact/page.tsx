import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "@/client/contact";
import { env } from "@/server/env";
import { Site } from "../site";
export const metadata: Metadata = { title: "Contact", description: "Write to TailClaim with a question, or about a statement we read wrong." };
export const dynamic = "force-dynamic";
export default function Page() {
  const to = env.named("CONTACT_EMAIL");
  return <Site><h1>Write to us</h1><div className="split even"><section className="sheet" aria-label="Your message"><ContactForm /></section><div><h2>About a statement</h2><p>Tell us the headings of its columns and what we read wrong. Please don&apos;t send the statement itself, or a customer&apos;s name.</p><h2>About a claim</h2><p>We can help with the program. We can&apos;t say whether you will win, or what your agreement means. A lawyer in your state can.</p>{to && <p>You can also write to <a href={`mailto:${to}`}>{to}</a>.</p>}<p>The <Link href="/help">help page</Link> may already have the answer.</p></div></div></Site>;
}
