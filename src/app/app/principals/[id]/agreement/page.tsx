import type { Metadata } from "next";
import { Do } from "@/client/account-forms";
import { Act } from "@/client/bits";
import { PrincipalForm } from "@/client/principal-form";
import { onPage } from "@/product/page";
export const metadata: Metadata = { title: "Agreement" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { ws, b } = await onPage(params);
  return <><PrincipalForm id={b.p.id} name={b.p.name} address={b.p.address} contact={b.p.contact} agreed={b.p.agreement_date ?? ""} terms={b.terms} words={b.words} />{!!b.terms.names?.length && <section className="sheet" aria-labelledby="names"><h2 id="names">Names you settled</h2><ul className="plain-list">{b.terms.names.map((n) => <li key={`${n.what}${n.name}`}>{n.as ? <><b>{n.name}</b> is the same {n.what} as <b>{n.as}</b>.</> : <><b>{n.name}</b> is a {n.what} without a rate of its own.</>} <Act quiet path={`/api/principals/${b.p.id}/names`} body={{ what: n.what, name: n.name, same: null }} of={n.name}>Ask again</Act></li>)}</ul></section>}{ws.role === "owner" && <p className="danger"><Do path={`/api/principals/${b.p.id}`} method="DELETE" confirm={`Delete ${b.p.name} with its orders, statements and letters? This can't be undone.`} then="/app">Delete this principal</Do></p>}</>;
}
