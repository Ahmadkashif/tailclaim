import { PDFDocument, type PDFFont, type PDFPage, rgb, StandardFonts } from "pdf-lib";
import { dollars } from "../engine/money.ts";
import { DRAFT, long, PART, type Schedule } from "./letters.ts";

/** Letters the printed face does not have become their plain form. */
const plain = (s: string) => s.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[^\n\x20-\x7e\xa1-\xff]/g, (c) => c.normalize("NFD").replace(/[^\x20-\x7e]/g, "") || "?");
const grey = rgb(0.35, 0.35, 0.35);
function fold(s: string, font: PDFFont, size: number, width: number): string[] {
  const rows: string[] = []; let row = "";
  for (let w of s.split(" ")) {
    while (font.widthOfTextAtSize(w, size) > width) { let n = w.length; while (n > 1 && font.widthOfTextAtSize(w.slice(0, n), size) > width) n--; if (row) { rows.push(row); row = ""; } rows.push(w.slice(0, n)); w = w.slice(n); }
    const next = row ? `${row} ${w}` : w;
    if (row && font.widthOfTextAtSize(next, size) > width) { rows.push(row); row = w; } else row = next;
  }
  return [...rows, row];
}
async function begin(title: string) { const doc = await PDFDocument.create(); doc.setTitle(title); doc.setCreator("TailClaim"); doc.setProducer("TailClaim"); return doc; }
function finish(doc: PDFDocument, font: PDFFont) {
  const pages = doc.getPages();
  pages.forEach((p, i) => { const t = `Page ${i + 1} of ${pages.length}`; p.drawText(DRAFT, { x: 54, y: 30, size: 8.5, font, color: grey }); p.drawText(t, { x: p.getWidth() - 54 - font.widthOfTextAtSize(t, 8.5), y: 30, size: 8.5, font, color: grey }); });
  return doc.save();
}

export async function letterPdf(body: string, title: string): Promise<Uint8Array> {
  const doc = await begin(title), font = await doc.embedFont(StandardFonts.TimesRoman), size = 11.5, line = 15.5, edge = 72, width = 612 - 2 * edge;
  let page = doc.addPage([612, 792]), y = 792 - edge;
  for (const para of plain(body).split("\n")) for (const r of fold(para, font, size, width)) { if (y < edge) { page = doc.addPage([612, 792]); y = 792 - edge; } if (r) page.drawText(r, { x: edge, y, size, font }); y -= line; }
  return finish(doc, font);
}

export async function schedulePdf(s: Schedule, dated: string): Promise<Uint8Array> {
  const doc = await begin(`Commission schedule, ${s.principal}`), font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold), size = 8.5, line = 11, W = 792, edge = 54;
  const cols: { head: string; w: number; right?: boolean; of: (r: Schedule["rows"][number]) => string }[] = [
    { head: "Order", w: 66, of: (r) => r.order }, { head: "Invoice", w: 60, of: (r) => r.invoice }, { head: "Customer", w: 122, of: (r) => r.customer }, { head: "Ordered", w: 54, of: (r) => r.placed ?? "" }, { head: "Shipped", w: 54, of: (r) => r.shipped ?? "" },
    { head: "Sales", w: 70, right: true, of: (r) => dollars(r.sales) }, { head: "Rate", w: 58, right: true, of: (r) => `${r.rate}${r.split === 100 ? "" : ` x ${r.split}%`}` }, { head: "Commission", w: 62, right: true, of: (r) => dollars(r.commission) }, { head: "Paid", w: 60, right: true, of: (r) => dollars(r.paid) }, { head: "Unpaid", w: 62, right: true, of: (r) => dollars(r.unpaid) },
  ];
  let page!: PDFPage, y = 0;
  const put = (t: string, x: number, f = font, sz = size, color = rgb(0, 0, 0)) => page.drawText(plain(t), { x, y, size: sz, font: f, color });
  const row = (cells: string[][], f = font) => { let x = edge; cols.forEach((c, i) => { cells[i]!.forEach((t, n) => { const tx = plain(t); page.drawText(tx, { x: c.right ? x + c.w - 6 - f.widthOfTextAtSize(tx, size) : x, y: y - n * line, size, font: f }); }); x += c.w; }); };
  const top = () => { page = doc.addPage([W, 612]); y = 612 - edge; };
  const heads = () => { row(cols.map((c) => [c.head]), bold); y -= 5; page.drawLine({ start: { x: edge, y }, end: { x: W - edge, y }, thickness: 0.7 }); y -= line + 1; };
  const room = (h: number) => { if (y - h < 54) { top(); heads(); } };
  top(); put(`Commission schedule: ${s.principal}`, edge, bold, 14); y -= 17;
  put(`Prepared by ${s.agency} on ${long(dated)}. The line ended on ${long(s.ended)}.`, edge, font, 9.5, grey); y -= 26;
  for (const [group, title, sum] of [["owed", PART.owed, s.owed], ["due", PART.due, s.notDue ?? 0], ["later", PART.later, s.later]] as const) {
    const rows = s.rows.filter((r) => r.group === group);
    if (!rows.length) continue;
    if (y < 130) top();
    put(title, edge, bold, 11); y -= 17; heads();
    for (const r of rows) {
      const cells = cols.map((c) => fold(plain(c.of(r)), font, size, c.w - 6)), tall = Math.max(...cells.map((c) => c.length)), note = `${r.why}${r.by ? ` Counted by ${r.by}.` : ""}${r.due ? ` Due ${r.due}.` : ""}`, notes = fold(plain(note), font, 7.5, W - 2 * edge - 60);
      room((tall + notes.length) * line); row(cells); y -= tall * line;
      for (const n of notes) { put(n, edge + 12, font, 7.5, grey); y -= line - 1; }
      y -= 4;
    }
    const total = (name: string, c: number) => { room(line); const t = dollars(c); put(name, edge, bold); page.drawText(t, { x: W - edge - 30 - bold.widthOfTextAtSize(t, size), y, size, font: bold }); y -= line + 3; };
    page.drawLine({ start: { x: edge, y: y + 8 }, end: { x: W - edge, y: y + 8 }, thickness: 0.7 }); y -= 4;
    total(title, sum);
    if (group === "owed" && s.received) { total("Received since the end", -s.received); total("Left to pay", s.left); }
    y -= 14;
  }
  return finish(doc, font);
}
