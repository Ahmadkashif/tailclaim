import { assertCanDelete } from "@/product/finished";
import { plainLines, WHY } from "@/product/kept";
import { dropStatement } from "@/product/reading";
import { checkStatement, CheckShape, principal, statementLines, type StatementRow } from "@/product/records";
import { api } from "@/server/api";

const brief = ({ id, principal_id, state, how, file_name, through, total, checked_by, checked_at }: StatementRow) => ({ id, principal_id, state, how, file_name, through, total, checked_by, checked_at });
export const GET = api(({ ws, params }) => { const s = ws.data.get<StatementRow>("statement", params.id!, "That statement"); return { statement: brief(s), lines: statementLines(ws, s.id) }; });
export const PUT = api(async ({ ws, params, body }) => {
  const given = await body(CheckShape), old = checkStatement(ws, params.id!, given, ws.user.name);
  ws.record("statement.checked", `${principal(ws, old.principal_id).name}: ${old.file_name}`, { state: old.state, through: old.through, total: old.total }, { through: given.through, total: given.total, lines: given.lines.length });
});
export const DELETE = api(({ ws, params }) => { const was = ws.data.get<StatementRow>("statement", params.id!, "That statement"); assertCanDelete(ws, was, WHY.statement); const lines = plainLines(statementLines(ws, was.id)), s = dropStatement(ws, was.id); ws.record("statement.deleted", s.file_name, { ...brief(s), lines }); });
