import { afterEach, expect, test, vi } from "vitest";
import { type Person, signUp } from "./helpers";
import { ending, order, principal } from "./made";

afterEach(() => { vi.useRealTimers(); });
// It is already January 15 in Tokyo, and still January 14 in Chicago. A workspace that moves there keeps the days it saved.
const SAVED = "2027-01-15", TODAY = "2027-01-14", BEFORE = "2027-01-13";
const at = (now: string) => vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });
const move = (p: Person, zone: string) => p.ok("PUT", "/api/workspace/zone", { zone });
const answer = async (r: Response) => [r.status, r.ok ? "" : (await r.json()).error];
const FINE = [200, ""], SENT = [400, "The letter was made after that day."], ANSWERED = [400, "The answer can't come before the letter."];
async function start() {
  at("2027-01-14T20:00:00Z");
  const p = await signUp(); await move(p, "Asia/Tokyo");
  const a = `/api/principals/${(await p.ok("POST", "/api/principals", principal("Birch"))).principal.id}`; await p.ok("POST", `${a}/orders`, order("1")); await p.ok("PUT", `${a}/end`, ending);
  const { letter } = await p.ok("POST", `${a}/letters`, { agency: "Fairlane", signer: "Sam" }), url = `/api/letters/${letter.id}`;
  return { p, put: async (x: object) => answer(await p.call("PATCH", url, x)), read: async () => (await p.ok("GET", url)).letter };
}

test("after a move west, a letter can be sent today, and saved again later", async () => {
  const { p, put, read } = await start(); await move(p, "America/Chicago");
  expect([await put({ sent_on: BEFORE }), await put({ sent_on: TODAY })]).toEqual([SENT, FINE]);
  expect(await read()).toMatchObject({ dated: SAVED, sent_on: TODAY });
  // The form sends every day again, and nothing about them is new.
  at("2027-01-20T20:00:00Z");
  expect(await put({ sent_on: TODAY, tracking: "RR 1", answered_on: "2027-01-19", answer_note: "They called." })).toEqual(FINE);
  expect(await put({ sent_on: BEFORE })).toEqual(SENT);
});

test("after a move west, a letter that was sent can be answered today, and saved again later", async () => {
  const { p, put, read } = await start(); expect(await put({ sent_on: SAVED })).toEqual(FINE); await move(p, "America/Chicago");
  expect([await put({ answered_on: BEFORE }), await put({ sent_on: SAVED, answered_on: TODAY })]).toEqual([ANSWERED, FINE]);
  at("2027-01-20T20:00:00Z");
  expect(await put({ sent_on: SAVED, answered_on: TODAY, answer_note: "They called." })).toEqual(FINE);
  expect(await put({ answered_on: BEFORE })).toEqual(ANSWERED);
  expect(await read()).toMatchObject({ sent_on: SAVED, answered_on: TODAY });
});

test("a letter that is sent in two days can't be answered today, with no move at all", async () => {
  const { put } = await start(); expect(await put({ sent_on: "2027-01-17" })).toEqual(FINE);
  expect(await put({ answered_on: SAVED })).toEqual(ANSWERED);
});
