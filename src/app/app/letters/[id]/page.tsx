import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { LetterDates, LetterText } from "@/client/end-forms";
import { askOwner, canDelete } from "@/product/finished";
import { sentBefore, WHY } from "@/product/kept";
import type { Schedule } from "@/product/letters";
import { type LetterRow, principal } from "@/product/records";
import { nice, plural, usd } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { dayOf } from "@/server/zone";
export const metadata: Metadata = { title: "Letter" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const ws = await pageWorkspace(), l = ws.data.find<LetterRow>("letter", (await params).id);
  if (!l) notFound();
  const p = principal(ws, l.principal_id), before = sentBefore(ws.data, l.id), s = JSON.parse(l.schedule) as Schedule, file = (k: string) => `/api/letters/${l.id}/file?kind=${k}`;
  return (
    <>
      <p className="back"><Link href={`/app/principals/${p.id}/end`}>{p.name}, claim</Link></p>
      <h1>Letter of {nice(l.dated)}, {usd(l.owed)}</h1>
      <p className="note">Draft for review by an attorney. Every page says so. Have a lawyer read it before you send it: a letter about money owed can matter later.</p>
      <div className="split side">
        <section aria-labelledby="words"><h2 id="words">The letter</h2>{l.sent_on && <p>Sent {nice(l.sent_on)}. The words are kept as they were.</p>}<LetterText id={l.id} body={l.body} locked={!!l.sent_on} />
          {before.length > 0 && <section aria-labelledby="before" className="earlier"><h2 id="before">Marked as sent before</h2>{before.map((m) => <details key={m.id}><summary>Sent {nice(m.sent_on)}, taken back by {m.back_by} on {nice(dayOf(ws, m.created_at))}</summary>{(m.tracking || m.answered_on) && <p>{[m.tracking && `Tracking: ${m.tracking}.`, m.answered_on && `Answered ${nice(m.answered_on)}.`].filter(Boolean).join(" ")}</p>}{m.answer_note && <p>{m.answer_note}</p>}<LetterText id={`${l.id}-${m.id}`} body={m.body} locked /></details>)}</section>}</section>
        <div>
          <section className="sheet" aria-labelledby="files"><h2 id="files">Files to send</h2><ul className="files"><li><a className="button" href={file("letter")} download>Letter, PDF</a></li><li><a className="button quiet" href={file("schedule")} download>Schedule, PDF</a></li><li><a className="button quiet" href={file("sheet")} download>Schedule, spreadsheet</a></li></ul><p>{plural(s.rows.length, "entry", "entries")} as they stood on {nice(l.dated)}. {usd(s.owed)} owed{s.received ? `, less ${usd(s.received)} received` : ""}.</p></section>
          <section className="sheet" aria-labelledby="dates"><h2 id="dates">Sent and answered</h2><LetterDates id={l.id} sent={l.sent_on} tracking={l.tracking} answered={l.answered_on} note={l.answer_note} /></section>
          {!canDelete(ws, l) ? <p>{WHY.letter} {askOwner(ws)}</p> : !l.sent_on && <p><Do path={`/api/letters/${l.id}`} method="DELETE" confirm="Delete this letter?" then={`/app/principals/${p.id}/end`}>Delete this letter</Do></p>}
        </div>
      </div>
    </>
  );
}
