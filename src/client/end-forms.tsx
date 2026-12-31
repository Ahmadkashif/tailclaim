"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { laws } from "@/engine/law";
import { Area, money, Pick } from "./bits";
import { Field, Form } from "./form";
import { send } from "./send";

const STATES = "Alabama,Alaska,Arizona,Arkansas,California,Colorado,Connecticut,Delaware,District of Columbia,Florida,Georgia,Hawaii,Idaho,Illinois,Indiana,Iowa,Kansas,Kentucky,Louisiana,Maine,Maryland,Massachusetts,Michigan,Minnesota,Mississippi,Missouri,Montana,Nebraska,Nevada,New Hampshire,New Jersey,New Mexico,New York,North Carolina,North Dakota,Ohio,Oklahoma,Oregon,Pennsylvania,Rhode Island,South Carolina,South Dakota,Tennessee,Texas,Utah,Vermont,Virginia,Washington,West Virginia,Wisconsin,Wyoming".split(",");
type End = { ended_on: string | null; ended_by: string | null; notice_on: string | null; notice_end: string | null; handled_money: number; law_state: string | null; law_fits: number };
export function EndForm({ id, end }: { id: string; end?: End }) {
  const router = useRouter(), [state, setState] = useState(end?.law_state ? laws[end.law_state]!.name : ""), law = Object.values(laws).find((l) => l.name === state) ?? null, [yes, setYes] = useState<boolean[]>(end?.law_fits && law ? law.fits.map(() => true) : []);
  const fits = !!law && law.fits.every((_, i) => yes[i]);
  return (
    <Form button={end ? "Save" : "Show me what is owed"} action={async (v) => {
      await send(`/api/principals/${id}/end`, { ended_on: v.on, ended_by: v.by, notice_on: v.notice || null, notice_end: v.noticeEnd || null, handled_money: v.handled === "on", law_state: law?.code ?? null, law_fits: fits }, "PUT");
      router.refresh(); return end ? "Saved." : undefined;
    }}>
      <div className="fields">
        <Field label="Last day of the agreement" name="on" type="date" defaultValue={end?.ended_on ?? ""} />
        <p data-part="field"><label htmlFor="ended-by">Who ended it</label><select id="ended-by" name="by" defaultValue={end?.ended_by ?? "principal"}><option value="principal">The principal</option><option value="agency">We did</option></select></p>
        <Field label="Day the notice was given" name="notice" type="date" defaultValue={end?.notice_on ?? ""} required={false} />
        {law?.code === "MN" && <Field label="Last day of the notice period" name="noticeEnd" type="date" defaultValue={end?.notice_end ?? ""} required={false} hint="If you were told to stop before it was over." />}
      </div>
      <Pick label="State where you took the orders" value={state} set={(s) => { setState(s); setYes([]); }} hint="Some states set a deadline for the last commissions."><option value="">Choose a state</option>{STATES.map((s) => <option key={s}>{s}</option>)}</Pick>
      {law && <fieldset className="fits"><legend>{law.name}&apos;s law is used only if all of these are true</legend>{law.fits.map((f, i) => <label className="tick" key={f}><input type="checkbox" checked={!!yes[i]} onChange={(e) => setYes(law.fits.map((_, n) => (n === i ? e.target.checked : !!yes[n])))} />{f}</label>)}
        {law.code === "KS" && <label className="tick"><input type="checkbox" name="handled" defaultChecked={!!end?.handled_money} />We handled the principal&apos;s money or goods. (This one gives the principal 10 more days.)</label>}
        <p><small>Not sure? Leave it open and ask a lawyer. The claim under your agreement works without it.</small></p></fieldset>}
      {state && !law && <p className="note">We have not read {state}&apos;s law at its source yet, so we don&apos;t say what it gives you. {state} may well have one: ask a lawyer. The claim under your agreement works the same.</p>}
    </Form>
  );
}
export function PaymentForm({ id }: { id: string }) {
  const router = useRouter();
  return <Form button="Record this payment" action={async (v, f) => { await send(`/api/principals/${id}/payments`, { received_on: v.on, amount: money(v.amount, "Amount"), note: v.note ?? "" }); f.reset(); router.refresh(); return "Recorded."; }}><div className="fields"><Field label="Day it arrived" name="on" type="date" /><Field label="Amount, $" name="amount" inputMode="decimal" /><Field label="Note" name="note" required={false} maxLength={500} /></div></Form>;
}
export function MakeLetter({ id, agency, signer }: { id: string; agency: string; signer: string }) {
  const router = useRouter();
  return <Form button="Make the letter and schedule" action={async (v) => { const { letter } = await send<{ letter: { id: string } }>(`/api/principals/${id}/letters`, { agency: v.agency, signer: v.signer }); router.push(`/app/letters/${letter.id}`); }}><div className="fields"><Field label="Your agency" name="agency" defaultValue={agency} maxLength={160} /><Field label="Who signs" name="signer" defaultValue={signer} maxLength={160} /></div></Form>;
}
export function LetterText({ id, body, locked }: { id: string; body: string; locked: boolean }) {
  const router = useRouter();
  if (locked) return <div className="letter-paper">{body}</div>;
  return <Form button="Save the wording" action={async (v) => { await send(`/api/letters/${id}`, { body: v.body }, "PATCH"); router.refresh(); return "Saved."; }}><Area label="The letter" name="body" defaultValue={body} rows={26} maxLength={20000} required /></Form>;
}
export function LetterDates({ id, sent, tracking, answered, note }: { id: string; sent: string | null; tracking: string; answered: string | null; note: string }) {
  const router = useRouter();
  return <Form button="Save the dates" action={async (v) => { await send(`/api/letters/${id}`, { sent_on: v.sent || null, tracking: v.tracking ?? "", answered_on: v.answered || null, answer_note: v.note ?? "" }, "PATCH"); router.refresh(); return "Saved."; }}><Field label="Sent on" name="sent" type="date" defaultValue={sent ?? ""} required={false} hint="From then on the words are kept as they were." /><Field label="Tracking number" name="tracking" defaultValue={tracking} required={false} maxLength={120} /><Field label="Answered on" name="answered" type="date" defaultValue={answered ?? ""} required={false} /><Area label="What they said" name="note" defaultValue={note} maxLength={2000} /></Form>;
}
