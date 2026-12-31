import type { Metadata } from "next";
import Link from "next/link";
import { laws } from "@/engine/law";
import { nice } from "@/product/words";
import { Site } from "../site";
export const metadata: Metadata = { title: "State laws on sales commission", description: "What the laws of Arizona, Kansas, Maryland, Minnesota and South Carolina say about a rep's commission after the end, with links to the states' own text." };
export default function Page() {
  return <Site><h1>What five states say about commission after the end</h1><p className="lead">Some states set a deadline for paying a sales rep after the agreement ends, and more to pay if it is missed. These are the ones we have read on the state&apos;s own website.</p>
    <nav className="jump" aria-label="States">{Object.values(laws).map((l) => <a key={l.code} href={`#${l.code}`}>{l.name}</a>)}</nav>
    {Object.values(laws).map((l) => <section className="state" key={l.code} id={l.code} aria-labelledby={`${l.code}h`}><div><h2 id={`${l.code}h`}>{l.name}</h2><p>{l.law}</p><p><small>Read {nice(l.opened)}. {l.links.map((x, i) => <span key={x.url}>{i > 0 && ", "}<a href={x.url} rel="noreferrer">{x.label}</a></span>)}</small></p></div><div><ul>{l.says.map((s) => <li key={s}>{s}</li>)}</ul><p><b>Keep in mind.</b> {l.mind.join(" ")}</p></div></section>)}
    <section className="sheet"><h2>Your state is not here?</h2><p>It may still have such a law. Ask a lawyer. TailClaim works for you all the same: the claim then rests on your agreement alone, and says so.</p><p>These are short summaries to help you ask the right question. They are not legal advice, and laws change. <Link href="/contact">Tell us</Link> if you see one that has.</p></section></Site>;
}
