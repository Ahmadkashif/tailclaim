import { z } from "zod";
import { guess } from "@/engine/read/table";
import { pasted, readList } from "@/product/reading";
import { api, form } from "@/server/api";
import { Oops } from "@/server/errors";
import { product } from "../../../../product.config";

const Kind = z.enum(["orders", "quotes"]);
/** Reads a list of orders or quotes and shows what it found. Nothing is saved until the person agrees to the rows. */
export const POST = api(async ({ req, body }) => {
  if ((req.headers.get("content-type") ?? "").startsWith("multipart/form-data")) {
    const f = await form(req), file = f.get("file"), kind = Kind.parse(f.get("kind"));
    if (!(file instanceof File) || !file.size) throw new Oops(400, "Choose a file first.");
    const grid = await readList(file, product.uploads.maxMb);
    return { grid, guess: guess(grid, kind) };
  }
  const x = await body(z.object({ kind: Kind, text: z.string().min(1, "Paste some rows first").max(1_000_000) })), grid = pasted(x.text);
  return { grid, guess: guess(grid, x.kind) };
});
