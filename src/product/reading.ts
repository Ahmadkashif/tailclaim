import { CannotRead } from "../engine/read/pdf.ts";
import { type Page, readTable, type ReadResult, tableGrid } from "../engine/read/pages.ts";
import { csvRows } from "../engine/read/sheet.ts";
import { guess } from "../engine/read/table.ts";
import { deleteFile, type FileRow, readFile, saveFile } from "../server/files.ts";
import { Oops } from "../server/errors.ts";
import type { Workspace } from "../server/workspace.ts";
import type { StatementRow, StoredGrid, StoredPage } from "./records.ts";

// One page is read at a time, so that ten photos at once cannot use up the server.
let queue: Promise<unknown> = Promise.resolve(), waiting = 0;
export async function inTurn<T>(run: () => Promise<T>): Promise<T> {
  if (waiting >= 12) throw new Oops(503, "Many pages are being read right now. Try again in a minute.");
  waiting++;
  const mine = queue.then(run, run);
  queue = mine.catch(() => {});
  try { return await mine; } finally { waiting--; }
}

type Where = Pick<Workspace, "id" | "data"> & { userId: string | null };
const plainly = (e: unknown) => (e instanceof CannotRead ? new Oops(422, e.message, "cannot_read") : e);
export const gridFrom = (r: Pick<ReadResult, "grid" | "unsure">): { grid: StoredGrid; columns: object } => { const g = guess(r.grid, "statement"); return { grid: { ...r.grid, head: g.head, sure: g.sure, unsure: r.unsure }, columns: g.columns }; };

export async function addStatement(ws: Where, principalId: string, given: File | { name: string; bytes: Uint8Array }): Promise<StatementRow> {
  const file = await saveFile(ws.id, ws.userId, given), made: FileRow[] = [file];
  try {
    const twin = ws.data.list<StatementRow>("statement", { where: { principal_id: principalId, file_hash: file.sha256 } })[0];
    if (twin) throw new Oops(409, `This file is already here, added as "${twin.file_name}".`, "same_file");
    const r = await inTurn(() => readTable(new Uint8Array(readFile(ws.id, file.id).data), file.type)), pages: StoredPage[] = [];
    for (const [i, p] of r.pages.entries()) pages.push({ width: p.width, height: p.height, file: p.picture ? await keep(ws, p, `${file.name}, page ${i + 1}.webp`, made) : null });
    return ws.data.insert<StatementRow>("statement", { principal_id: principalId, state: "draft", how: r.how, file_id: file.id, file_name: file.name, file_hash: file.sha256, pages, ...gridFrom(r) });
  } catch (e) {
    for (const f of made) deleteFile(ws.id, f.id);
    throw plainly(e);
  }
}
async function keep(ws: Where, p: Page, name: string, made: FileRow[]) {
  const f = await saveFile(ws.id, ws.userId, { name, bytes: p.picture! }); made.push(f); return f.id;
}
export function pasted(textGiven: string) { try { return tableGrid(csvRows(textGiven)); } catch (e) { throw plainly(e); } }
export function pasteStatement(ws: Where, principalId: string, textGiven: string) {
  return ws.data.insert<StatementRow>("statement", { principal_id: principalId, state: "draft", how: "table", file_name: "Pasted rows", ...gridFrom({ grid: pasted(textGiven), unsure: [] }) });
}
/** Reads a list of orders or quotes. The file is not kept: only the rows the person agrees to are. */
export async function readList(file: File, max: number) {
  if (file.size > max * 1e6) throw new Oops(413, `That file is over ${max} MB.`);
  const { fileTypeFromBuffer } = await import("file-type"), bytes = new Uint8Array(await file.arrayBuffer()), type = (await fileTypeFromBuffer(bytes))?.mime ?? (bytes.includes(0) ? "" : "text/plain");
  if (!["text/plain", "application/pdf", "image/png", "image/jpeg", "image/webp", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"].includes(type)) throw new Oops(415, "We can't read that kind of file here. Use Excel (.xlsx), CSV, PDF or a photo.");
  try { return (await inTurn(() => readTable(bytes, type))).grid; } catch (e) { throw plainly(e); }
}
export function dropStatement(ws: Where, id: string) {
  const s = ws.data.remove<StatementRow>("statement", id, "That statement");
  for (const f of [s.file_id, ...(JSON.parse(s.pages) as StoredPage[]).map((p) => p.file)]) if (f) try { deleteFile(ws.id, f); } catch { /* It is gone already. */ }
  return s;
}
