import Link from "next/link";
import type { ReactNode } from "react";
import { Tabs } from "@/client/bits";
import { onPage } from "@/product/page";
import { nice } from "@/product/words";

export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ id: string }> }) {
  const { b } = await onPage(params), at = `/app/principals/${b.p.id}`, drafts = b.statements.filter((s) => s.state === "draft").length;
  return (
    <>
      <p className="back"><Link href="/app">All principals</Link></p>
      <div className="title"><h1>{b.p.name}</h1>{b.p.ended_on && <p className="ended">Ended {nice(b.p.ended_on)}</p>}</div>
      <div className="tabs"><Tabs label={b.p.name} items={[[at, "Short or missing", b.open.length ? String(b.open.length) : undefined], [`${at}/orders`, "Orders"], [`${at}/quotes`, "Quotes"], [`${at}/statements`, "Statements", drafts ? String(drafts) : undefined], [`${at}/agreement`, "Agreement"], [`${at}/end`, b.p.ended_on ? "Claim" : "If it ends"]]} /></div>
      {children}
    </>
  );
}
