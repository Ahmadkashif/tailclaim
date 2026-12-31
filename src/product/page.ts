import { notFound } from "next/navigation";
import { cache } from "react";
import { Oops } from "@/server/errors";
import { pageWorkspace } from "@/server/page";
import { book } from "./records";

const load = cache(async (id: string) => { const ws = await pageWorkspace(); return { ws, b: book(ws, id) }; });
/** The workspace and one principal's records, or the "not found" page. */
export async function onPage(params: Promise<{ id: string }>) {
  try { return await load((await params).id); } catch (e) { if (e instanceof Oops && e.status === 404) notFound(); throw e; }
}
