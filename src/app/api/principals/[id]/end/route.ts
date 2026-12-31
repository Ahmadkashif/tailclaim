import { EndShape, principal } from "@/product/records";
import { api } from "@/server/api";

const kept = (p: object) => Object.fromEntries(Object.entries(p).filter(([k]) => /^(ended|notice|handled|law)_/.test(k)));
export const PUT = api(async ({ ws, params, body }) => {
  const old = principal(ws, params.id!), e = await body(EndShape), fits = !!e.law_state && e.law_fits;
  const p = ws.data.update("principal", old.id, { ...e, law_fits: fits, law_by: fits ? ws.user.name : "" });
  ws.record("line.ended", old.name, kept(old), kept(p));
});
/** The line is open again. Decisions, payments and letters stay. */
export const DELETE = api(({ ws, params }) => {
  const old = principal(ws, params.id!);
  ws.data.update("principal", old.id, { ended_on: null, ended_by: null, notice_on: null, notice_end: null, handled_money: 0, law_state: null, law_fits: 0, law_by: "" });
  ws.record("line.reopened", old.name, kept(old));
});
