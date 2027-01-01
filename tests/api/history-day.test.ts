import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { db } from "@/server/db";
import { signUp } from "./helpers";

const server = vi.hoisted(() => ({ ws: null as unknown }));
vi.mock("@/server/page", () => ({ pageWorkspace: async () => server.ws }));

// In the first two the day in UTC is one ahead, and in the last one it is one behind.
test.each([
  ["America/New_York", "2027-01-15T01:00:00.000Z", "Jan 14, 2027", /8:00\s(PM) EST/],
  ["America/Los_Angeles", "2027-01-15T01:00:00.000Z", "Jan 14, 2027", /5:00\s(PM) PST/],
  ["Asia/Tokyo", "2027-01-14T20:00:00.000Z", "Jan 15, 2027", /5:00\s(AM) GMT\+9/],
])("%s: the history gives the day and time there", async (zone, at, day, time) => {
  const p = await signUp(); await p.ok("PUT", "/api/workspace/zone", { zone });
  db().prepare("update audit set at = ? where workspace_id = ?").run(at, p.ws);
  server.ws = { id: p.ws, role: "owner" };
  const { default: Page } = await import("@/app/app/history/page"), html = renderToStaticMarkup(createElement("div", null, await Page()));
  expect(html).toContain(`>${day}</time>`); expect(html).toMatch(time); expect(html).not.toContain("UTC");
});
