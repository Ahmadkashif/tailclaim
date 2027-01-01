import { afterEach, expect, test, vi } from "vitest";
import { addDays } from "@/engine/dates";
import { db } from "@/server/db";
import { signUp } from "./helpers";
import { ending, order, principal } from "./made";

afterEach(() => { vi.useRealTimers(); });

// In the first two the day in UTC is one ahead, and in the last one it is one behind.
test.each([["America/New_York", "2027-01-15T01:00:00Z", "2027-01-14"], ["America/Los_Angeles", "2027-01-15T01:00:00Z", "2027-01-14"], ["Asia/Tokyo", "2027-01-14T20:00:00Z", "2027-01-15"]])("%s: a letter and a payment go by the day there", async (zone, now, day) => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });
  const p = await signUp(); await p.ok("PUT", "/api/workspace/zone", { zone });
  const at = `/api/principals/${(await p.ok("POST", "/api/principals", principal("Birch"))).principal.id}`;
  await p.ok("POST", `${at}/orders`, order("1")); await p.ok("PUT", `${at}/end`, ending);

  const { letter } = await p.ok("POST", `${at}/letters`, { agency: "Fairlane", signer: "Sam" }), sent = (sent_on: string) => p.call("PATCH", `/api/letters/${letter.id}`, { sent_on });
  expect((await p.ok("GET", `/api/letters/${letter.id}`)).letter.dated).toBe(day);
  expect((await sent(addDays(day, -1))).status).toBe(400);
  expect((await sent(day)).status).toBe(200);

  const pay = (received_on: string) => p.call("POST", `${at}/payments`, { received_on, amount: 100 });
  expect((await pay(addDays(day, 1))).status).toBe(400);
  expect((await pay(day)).status).toBe(200);
});

test("a new zone doesn't move a day that is already saved", async () => {
  const p = await signUp(), { id } = (await p.ok("POST", "/api/principals", principal("Birch"))).principal, at = `/api/principals/${id}`;
  await p.ok("POST", `${at}/orders`, order("1")); await p.ok("PUT", `${at}/end`, ending);
  const { letter } = await p.ok("POST", `${at}/letters`, { agency: "Fairlane", signer: "Sam" }), day = (await p.ok("GET", `/api/letters/${letter.id}`)).letter.dated;
  await p.ok("PATCH", `/api/letters/${letter.id}`, { sent_on: day }); await p.ok("POST", `${at}/payments`, { received_on: day, amount: 100 });
  const saved = () => ["letter", "payment", "principal", "shipment"].map((t) => db().prepare(`select * from "${t}" where workspace_id = ?`).all(p.ws)), before = saved();
  for (const zone of ["Pacific/Honolulu", "Pacific/Auckland"]) { await p.ok("PUT", "/api/workspace/zone", { zone }); expect(saved()).toEqual(before); }
});
