import { letterPdf, schedulePdf } from "@/product/letter-pdf";
import { type Schedule, scheduleCsv } from "@/product/letters";
import type { LetterRow } from "@/product/records";
import { api, download } from "@/server/api";
import { Oops } from "@/server/errors";

/** ?kind=letter, schedule or sheet. */
export const GET = api(async ({ ws, params, req }) => {
  const l = ws.data.get<LetterRow>("letter", params.id!, "That letter"), s = JSON.parse(l.schedule) as Schedule, kind = new URL(req.url).searchParams.get("kind"), name = `${s.principal.replace(/[^\w]+/g, "-")}-${l.dated}`;
  if (kind === "letter") return download(new Uint8Array(await letterPdf(l.body, `Letter to ${s.principal}`)), `letter-${name}.pdf`, "application/pdf");
  if (kind === "schedule") return download(new Uint8Array(await schedulePdf(s, l.dated)), `schedule-${name}.pdf`, "application/pdf");
  if (kind === "sheet") return download(scheduleCsv(s), `schedule-${name}.csv`, "text/csv");
  throw new Oops(404, "There is no such file.");
});
