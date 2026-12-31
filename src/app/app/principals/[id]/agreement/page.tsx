import type { Metadata } from "next";
import { Do } from "@/client/account-forms";
import { PrincipalForm } from "@/client/principal-form";
import { onPage } from "@/product/page";
export const metadata: Metadata = { title: "Agreement" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { ws, b } = await onPage(params);
  return <><PrincipalForm id={b.p.id} name={b.p.name} address={b.p.address} contact={b.p.contact} agreed={b.p.agreement_date ?? ""} terms={b.terms} words={b.words} />{ws.role === "owner" && <p className="danger"><Do path={`/api/principals/${b.p.id}`} method="DELETE" confirm={`Delete ${b.p.name} with its orders, statements and letters? This can't be undone.`} then="/app">Delete this principal</Do></p>}</>;
}
