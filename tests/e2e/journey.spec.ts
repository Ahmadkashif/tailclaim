import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import Database from "better-sqlite3";
import { pdfWords } from "../../src/engine/read/pdf.ts";
import { layouts, pdf, type Truth } from "../made/statements.ts";
import { checkPage, lastMail, linkIn, newEmail, openMenu, password, signIn, signUp } from "./helpers";

// Each run has its own address, so the sign-up limit does not stop the tests.
test.beforeEach(async ({ context }, info) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": `10.1.${info.workerIndex}.${info.parallelIndex + info.testId.charCodeAt(0) + info.testId.charCodeAt(5)}` });
});
const site = ["/", "/how-it-works", "/states", "/pricing", "/method", "/help", "/contact", "/privacy", "/terms", "/sign-up", "/sign-in", "/forgot", "/reset", "/no-such-page"];
const watch = (page: Page) => { const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); }); return errors; };
const line = (customer: string, invoice: string, date: string, order: string, sales: number, pct: number): Truth => ({ customer, invoice, date, order, sales, pct, commission: Math.round((sales * pct) / 100) });
const ORDERS = ["Order\tCustomer\tProduct\tOrder date\tAmount\tShip date\tInvoice", "A-1\tBirch Supply\tValves\t05/04/2026\t10,000.00\t06/02/2026\t901", "A-2\tDelmar Controls\tActuators\t05/11/2026\t20,000.00\t06/09/2026\t902", "A-3\tKeystone Tool\tValves\t05/18/2026\t5,000.00\t06/16/2026\t903", "A-4\tBirch Supply\tValves\t07/20/2026\t8,000.00\t09/10/2026\t904"].join("\n");

test("from sign-up to a letter, with the agency's own files", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = watch(page);
  await signUp(page, "Owner", "Lakeside Reps");
  await expect(page.getByRole("heading", { name: "Start with one principal" })).toBeVisible();
  await checkPage(page);
  await page.getByRole("link", { name: "Add your first principal" }).click();
  await page.getByLabel("Name of the principal").fill("Northway Valve");
  await page.getByLabel("Address, for letters").fill("1 Example Road\nDover, DE 19901");
  await page.getByLabel("Rate, %").fill("5");
  await page.getByRole("button", { name: "Add another rate" }).click();
  await page.getByLabel("Product").nth(1).fill("Actuators");
  await page.getByLabel("Rate, %").nth(1).fill("7");
  await page.getByLabel("Orders placed before the end").selectOption("all");
  await page.getByLabel("The agreement's own words").last().fill("Commission is paid on all orders received before termination.");
  await checkPage(page);
  await page.getByRole("button", { name: "Add this principal" }).click();
  await page.waitForURL(/principals\/(?!new)[\w-]+/);
  const home = /\/app\/principals\/[\w-]+/.exec(page.url())![0];

  await page.goto(`${home}/orders`);
  await page.getByLabel("Paste from Excel or Sheets").fill(ORDERS);
  await page.getByRole("button", { name: "Read these rows" }).click();
  await expect(page.getByRole("heading", { name: "Check the columns" })).toBeVisible();
  await checkPage(page);
  await page.getByRole("button", { name: /^Add \d+ rows$/ }).click();
  await expect(page.getByText("4 orders, $43,000.00 of sales.")).toBeVisible();
  await checkPage(page);

  // A-2 is paid at the old rate and A-3 is not on the statement.
  const paid = [line("Birch Supply", "901", "2026-06-02", "A-1", 1_000_000, 5), line("Delmar Controls", "902", "2026-06-09", "A-2", 2_000_000, 5)];
  await page.goto(`${home}/statements`);
  await page.getByLabel("Commission statement").setInputFiles({ name: "june.pdf", mimeType: "application/pdf", buffer: Buffer.from(await pdf(paid, layouts.plain!)) });
  await page.getByRole("button", { name: "Read this statement" }).click();
  await page.waitForURL(/statements\/[\w-]+$/);
  await expect(page.getByRole("heading", { name: "Is this what the statement says?" })).toBeVisible();
  await expect(page.getByLabel("Commission, $, line 2")).toHaveValue(/1,?000\.00/);
  await checkPage(page);
  await page.getByLabel("Last day it covers").fill("2026-07-31");
  // A wrong figure is caught by the printed total.
  await page.getByLabel("Total printed on it, $").fill("1,600.00");
  await expect(page.getByText("differ by $100.00")).toBeVisible();
  await page.getByLabel("Total printed on it, $").fill("1,500.00");
  await page.getByRole("button", { name: "Check it against my orders" }).click();
  await expect(page.getByRole("heading", { name: "$650.00 short on 2 orders" })).toBeVisible();
  await expect(page.getByText("It was paid at 5%. The agreement gives 7%.").first()).toBeVisible();
  await checkPage(page);
  await page.getByRole("button", { name: "Settled, order A-3" }).click();
  await expect(page.getByRole("heading", { name: "$400.00 short on 1 order" })).toBeVisible();
  await page.getByRole("button", { name: "Undo, order A-3" }).click();
  await expect(page.getByRole("heading", { name: "$650.00 short on 2 orders" })).toBeVisible();

  await page.goto(`${home}/end`);
  await checkPage(page);
  await page.getByLabel("Last day of the agreement").fill("2026-07-31");
  await page.getByRole("button", { name: "Show me what is owed" }).click();
  // 400 + 250 that were short, and 400 on the order that shipped after the end.
  await expect(page.locator(".claim-top .figure")).toHaveText("$1,050.00");
  await checkPage(page);
  await page.getByRole("button", { name: "Leave it out, order A-4" }).click();
  await expect(page.locator(".claim-top .figure")).toHaveText("$650.00");
  await page.getByRole("button", { name: "Undo, order A-4" }).click();
  await expect(page.locator(".claim-top .figure")).toHaveText("$1,050.00");
  await page.getByRole("button", { name: "Make the letter and schedule" }).click();
  await page.waitForURL(/letters\/[\w-]+$/);
  await expect(page.getByRole("textbox", { name: "The letter" })).toHaveValue(/Commission is paid on all orders received before termination\./);
  await checkPage(page);
  for (const [link, words] of [["Letter, PDF", ["$1,050.00", "Draft for review by an attorney"]], ["Schedule, PDF", ["A-2", "A-3", "A-4", "$1,050.00", "Draft for review by an attorney"]]] as const) {
    const got = page.waitForEvent("download"); await page.getByRole("link", { name: link }).click();
    const text = (await pdfWords(new Uint8Array(readFileSync(await (await got).path())))).flatMap((p) => p.words.map((w) => w.text)).join(" ").replace(/\s+/g, " ");
    for (const w of words) expect(text).toContain(w);
  }
  await page.goto(`${home}/end`);
  await page.getByText("Record a payment", { exact: true }).click();
  await page.getByLabel("Day it arrived").fill("2026-10-05");
  await page.getByLabel("Amount, $").fill("500");
  await page.getByRole("button", { name: "Record this payment" }).click();
  await expect(page.locator(".claim-top .figure")).toHaveText("$550.00");
  await page.goto("/app/history"); await checkPage(page);
  expect(errors).toEqual([]);
});

test("a silent agreement leaves the order to the owner, and a statement can be typed", async ({ page }) => {
  await signUp(page, "Owner", "Typed Reps");
  await page.goto("/app/principals/new");
  await page.getByLabel("Name of the principal").fill("Quiet Pump");
  await page.getByLabel("Rate, %").fill("6");
  await page.getByRole("button", { name: "Add this principal" }).click();
  await page.waitForURL(/principals\/(?!new)[\w-]+/);
  const home = /\/app\/principals\/[\w-]+/.exec(page.url())![0];
  await page.goto(`${home}/orders`);
  await page.getByText("Add one order").click();
  await page.getByLabel("Order or PO number").fill("77"); await page.getByLabel("Customer").fill("Fulton Tool");
  await page.getByLabel("Day it was placed").fill("2026-06-01"); await page.getByLabel("Order amount, $").fill("1000");
  await page.getByRole("button", { name: "Add a shipment" }).click();
  await page.getByLabel("Shipped or invoiced on").fill("2026-08-20"); await page.getByLabel("Invoice", { exact: true }).fill("5"); await page.getByLabel("Amount, $", { exact: true }).fill("1000");
  await page.getByRole("button", { name: "Add this order" }).click();
  await expect(page.getByText("1 order, $1,000.00 of sales.")).toBeVisible();
  await page.goto(`${home}/statements`);
  await page.getByRole("button", { name: "Type one in" }).click();
  await page.waitForURL(/statements\/[\w-]+$/);
  await checkPage(page);
  await page.goto(`${home}/end`);
  await page.getByLabel("Last day of the agreement").fill("2026-07-31");
  await page.getByRole("button", { name: "Show me what is owed" }).click();
  await expect(page.getByRole("heading", { name: "For you to decide" })).toBeVisible();
  await expect(page.locator(".claim-top .figure")).toHaveText("$0.00");
  await page.getByRole("button", { name: /^Count.*, order 77/ }).click();
  await expect(page.locator(".claim-top .figure")).toHaveText("$60.00");
  await expect(page.getByText("Counted by Owner")).toBeVisible();
});

test("money taken back, a name written another way, and a payment that is not due yet", async ({ page }) => {
  test.setTimeout(180_000); const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message));
  await signUp(page, "Owner", "Third Reps"); const post = async (path: string, data: object, method = "POST") => { const r = await page.request.fetch(path, { method, data, headers: { origin: new URL(page.url()).origin } }); expect(r.ok(), `${path} ${r.status()}`).toBe(true); return r.json().catch(() => ({})); };
  const now = new Date().toISOString().slice(0, 10), id = (await post("/api/principals", { name: "Corbin Pump", terms: { rates: [{ pct: 5 }, { customer: "Fern Supply", pct: 7 }], split: 100, earned: "shipped", pays: { days: 30, from: "month-end" }, tail: { orders: "all" } } })).principal.id as string, at = `/api/principals/${id}`;
  const order = (no: string, customer: string, shipped_on: string) => post(`${at}/orders`, { no, customer, placed_on: "2026-06-01", amount: 1_000_000, shipments: [{ shipped_on, invoice: `I-${no}`, amount: 1_000_000 }] });
  await order("A1", "Birch", "2026-07-10"); await order("A2", "Fern Supply Co.", "2026-07-12");
  const line = (order_no: string, commission: number, customer = "Birch") => ({ order_no, invoice: "", customer, invoice_date: null, sales: null, pct: null, commission }), put = async (through: string, lines: object[]) => post(`/api/statements/${(await post(`${at}/statements`, { typed: true })).statement.id}`, { through, total: null, lines }, "PUT");
  await put("2026-10-31", [line("A1", 50_000), line("A2", 50_000, "Fern Supply Co.")]); await put("2026-11-30", [line("A1", -50_000), line("", -7_000, "Delmar")]);

  await page.goto(`/app/principals/${id}`);
  await expect(page.getByRole("heading", { name: "$500.00 short on 1 order" })).toBeVisible(); await expect(page.getByText("$500.00 of commission was taken back, and no return on the order explains it.").first()).toBeVisible();
  await expect(page.getByText("Another $70.00 was taken back, and no order explains it.")).toBeVisible(); await expect(page.getByText(/Is Fern Supply Co. the same customer as Fern Supply/)).toBeVisible(); await checkPage(page);
  await page.goto(`/app/principals/${id}/end`); await page.getByLabel("Last day of the agreement").fill("2026-11-30"); await page.getByRole("button", { name: "Show me what is owed" }).click();
  await expect(page.locator(".claim-top .figure")).toHaveText("$500.00"); await expect(page.getByText("Not known yet")).toHaveCount(4); await expect(page.getByText("Every order is paid")).toHaveCount(0); await checkPage(page);
  await page.getByRole("button", { name: "Yes, the same, Fern Supply Co." }).click(); await expect(page.locator(".claim-top .figure")).toHaveText("$700.00");
  await order("A3", "Birch", now); await page.reload(); await expect(page.locator(".claim-top .figure")).toHaveText("$700.00"); await expect(page.getByRole("heading", { name: /^Earned, not due yet/ })).toBeVisible(); await checkPage(page);

  // Everything settled but one line that fits no order.
  await put("2026-12-31", [line("A1", 50_000), line("A2", 20_000, "Fern Supply Co.")]); await page.goto(`/app/principals/${id}`); await expect(page.getByRole("heading", { name: "$70.00 was taken back, and no order explains it" })).toBeVisible(); await checkPage(page);
  await page.goto("/app"); await checkPage(page); await page.goto(`/app/principals/${id}`);
  await page.getByRole("button", { name: /^It is explained/ }).click(); await expect(page.getByRole("heading", { name: "Nothing is short", exact: true })).toBeVisible();
  await page.goto(`/app/principals/${id}/agreement`); await expect(page.getByRole("heading", { name: "Names you settled" })).toBeVisible(); await checkPage(page);
  await page.goto("/app/history"); await expect(page.getByText("Name settled: the same")).toBeVisible(); expect(errors).toEqual([]);
});

test("the tape on the home page moves, and every answer changes the sum", async ({ page }) => {
  await page.goto("/");
  const tape = page.getByRole("slider", { name: "Day the line ended" }), sum = page.locator(".answer b");
  await expect(sum).toHaveText("$5,734.50");
  await tape.focus(); await page.keyboard.press("Home");
  await expect(page.locator(".answer")).toContainText("Apr 6, 2026"); await expect(sum).toHaveText("$852");
  for (let i = 0; i < 6; i++) await page.keyboard.press("End");
  await expect(page.locator(".answer")).toContainText("Sep 25, 2026"); await expect(sum).toHaveText("$0");
  await tape.fill("96"); await expect(sum).toHaveText("$5,734.50");
  const says = page.getByLabel("After the end, the agreement");
  await says.selectOption("shipped-within"); await expect(sum).toHaveText("$1,725.30");
  await says.selectOption("none"); await expect(sum).toHaveText("$0");
  await says.selectOption("silent"); await expect(page.locator(".answer")).toContainText("yours to decide");
  await page.getByLabel("They paid, $").fill("917.28"); await expect(page.getByText("Right to the cent")).toBeVisible();
  await page.getByLabel("They paid, $").fill("x"); await expect(page.getByText("Enter numbers in all four boxes.")).toBeVisible();
});

test("every screen of the sample opens, fits and is accessible", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = watch(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Try it with sample data" }).click();
  await page.waitForURL("**/app");
  await expect(page.getByText("This is sample data")).toBeVisible();
  const { principals } = await (await page.request.get("/api/principals")).json() as { principals: { id: string }[] };
  for (const path of ["/app", "/app/history", "/app/settings", "/app/principals/new", ...principals.flatMap(({ id }) => ["", "/orders", "/quotes", "/statements", "/agreement", "/end"].map((p) => `/app/principals/${id}${p}`))]) { await page.goto(path); await checkPage(page); }
  for (const { id } of principals) for (const [at, link] of [["/orders", "tbody th a"], ["/statements", "tbody th a"], ["/end", "a[href^='/app/letters/']"]] as const) {
    await page.goto(`/app/principals/${id}${at}`); const to = page.locator(link).first();
    if (await to.count()) { await page.goto((await to.getAttribute("href"))!); await checkPage(page); }
  }
  expect(errors).toEqual([]);
});

test("the made-up statement on the help page can be read", async ({ page }) => {
  await page.goto("/help"); await page.getByText("Can I try it without a statement?").click();
  const file = await (await page.request.get("/sample-statement.pdf")).body();
  await signUp(page, "Owner", "Trying Reps"); await page.goto("/app/principals/new");
  await page.getByLabel("Name of the principal").fill("Hartwell"); await page.getByLabel("Rate, %").fill("5");
  await page.getByRole("button", { name: "Add this principal" }).click(); await page.waitForURL(/principals\/(?!new)[\w-]+/);
  await page.goto(`${/\/app\/principals\/[\w-]+/.exec(page.url())![0]}/statements`);
  await page.getByLabel("Commission statement").setInputFiles({ name: "sample.pdf", mimeType: "application/pdf", buffer: file });
  await page.getByRole("button", { name: "Read this statement" }).click(); await page.waitForURL(/statements\/[\w-]+$/);
  await expect(page.getByLabel("Commission, $, line 4")).toHaveValue(/1,?135\.00/);
});

test("invite, reset the password, export and delete", async ({ page, browser }) => {
  const email = await signUp(page), guest = newEmail("guest");
  await page.goto("/app/settings");
  // The zone came from the browser when the workspace was made.
  const zone = page.getByRole("combobox", { name: "Time zone" }); await expect(zone).toHaveValue(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone));
  await zone.selectOption("America/Los_Angeles"); await page.getByRole("button", { name: "Save time zone" }).click(); await expect(page.getByText("Saved.")).toBeVisible();
  await page.reload(); await expect(zone).toHaveValue("America/Los_Angeles");
  await page.getByLabel("Email of the person to invite").fill(guest);
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(page.getByText(guest)).toBeVisible();
  const other = await browser.newContext(), theirs = await other.newPage();
  await theirs.goto(linkIn(lastMail(guest)));
  await expect(theirs.getByRole("heading", { name: "Join Corner Shop" })).toBeVisible();
  await checkPage(theirs);
  await theirs.getByLabel("Your name").fill("Guest"); await theirs.getByLabel("Password").fill(password);
  await theirs.getByRole("button", { name: "Create account and join" }).click();
  await theirs.waitForURL("**/app");
  await theirs.goto("/app/settings");
  await expect(theirs.getByRole("button", { name: "Delete workspace" })).toHaveCount(0);
  await expect(theirs.getByText("Pacific. An owner can change it.")).toBeVisible(); await expect(theirs.getByRole("combobox", { name: "Time zone" })).toHaveCount(0);
  await other.close();
  await page.goto("/app"); await openMenu(page);
  await page.getByRole("button", { name: "Sign out" }).click(); await page.waitForURL("**/");
  await page.goto("/forgot"); await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send me a link" }).click();
  await expect(page.getByText("a link is on its way")).toBeVisible();
  await page.goto(linkIn(lastMail(email)));
  await page.getByLabel("New password").fill("a brand new password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await page.waitForURL("**/sign-in?reset=1");
  await signIn(page, email, "a brand new password");
  for (const path of ["/app/account", "/app/settings"]) { await page.goto(path); await checkPage(page); }
  const zip = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download everything" }).click();
  expect((await zip).suggestedFilename()).toMatch(/\.zip$/);
  await page.getByRole("button", { name: "Delete workspace" }).click();
  await page.getByRole("button", { name: "Yes, delete workspace" }).click();
  await page.waitForURL("**/welcome");
});

test("on a phone the links are behind one Menu button, and the contact form sends", async ({ page }, info) => {
  await page.goto("/");
  const button = page.getByRole("button", { name: "Menu", exact: true }), link = page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Help" });
  if (info.project.name === "phone") {
    await expect(link).toBeHidden(); expect((await page.locator("header").boundingBox())!.height).toBeLessThan(80);
    await button.click(); await checkPage(page); await page.keyboard.press("Escape"); await expect(link).toBeHidden(); await expect(button).toBeFocused(); await button.click();
  } else await expect(button).toBeHidden();
  await link.click(); await page.waitForURL("**/help"); await page.goto("/contact");
  await page.getByLabel("Your name").fill("Sam"); await page.getByLabel("Email").fill("sam@example.com"); await page.getByLabel("Message", { exact: true }).fill("Hello there");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Your message is saved")).toBeVisible();
});

test("wrong password says so", async ({ page }) => {
  await page.goto("/sign-in"); await page.getByLabel("Email").fill("nobody@example.com"); await page.getByLabel("Password").fill("not the password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible();
});

test("every public page is accessible and fits the screen", async ({ page }) => {
  for (const path of site) { await page.goto(path); await checkPage(page); }
});

test("shipments of one day and rates of one day are not guessed at", async ({ page }) => {
  await signUp(page, "Owner", "One Day Reps");
  const call = (method: string, path: string, body: object) => page.evaluate(async ([m, p, b]) => { const r = await fetch(p!, { method: m, headers: { "content-type": "application/json" }, body: b }); if (!r.ok) throw new Error(await r.text()); return r.json(); }, [method, path, JSON.stringify(body)]);
  const terms = { rates: [{ tiers: [{ upTo: 100_000, pct: 10 }, { upTo: null, pct: 5 }] }], split: 100, earned: "shipped", pays: null, tail: { orders: "all" } };
  const home = `/principals/${(await call("POST", "/api/principals", { name: "Same Day Valve", terms })).principal.id}`;
  for (const no of ["71", "72"]) await call("POST", `/api${home}/orders`, { no, customer: "Birch Supply", placed_on: "2026-05-04", amount: 200_000, shipments: ["a", "b"].map((x) => ({ shipped_on: "2026-06-02", invoice: no + x, amount: 100_000 })) });
  const { statement } = await call("POST", `/api${home}/statements`, { typed: true }), line = (no: string, x: string, commission: number) => ({ order_no: no, invoice: no + x, customer: "Birch Supply", invoice_date: "2026-06-02", sales: 100_000, pct: null, commission });
  await call("PUT", `/api/statements/${statement.id}`, { through: "2026-06-30", total: null, lines: [line("71", "a", 5000), line("71", "b", 10_000), line("72", "a", 5000), line("72", "b", 8000)] });
  await page.goto(`/app${home}`);
  await expect(page.getByRole("heading", { name: "$20.00 short on 1 order" })).toBeVisible();
  const ask = page.getByLabel("Message about what is short");
  await expect(ask).toHaveValue(/Order 72, invoice 72b/); await expect(ask).not.toHaveValue(/Order 71/);
  await page.getByText("3 payments right to the cent").click();
  await expect(page.getByText("Together they come out right.").first()).toBeVisible();
  await checkPage(page);
  await page.goto(`/app${home}/agreement`);
  await page.getByRole("button", { name: "Add another rate" }).click();
  await page.getByLabel("Rate, %").last().fill("7");
  await page.getByRole("button", { name: "Save the agreement" }).click();
  await expect(page.getByText(/and rate 2 \(7%\) are both for all customers and products, and neither has a first day/)).toBeVisible();
  // Saved like that before it was refused.
  const db = new Database(".e2e-data/app.db");
  db.prepare("update principal set terms = ? where name = 'Same Day Valve'").run(JSON.stringify({ ...terms, rates: [{ pct: 5 }, { pct: 7 }] })); db.close();
  await page.goto(`/app${home}`);
  await expect(page.getByRole("heading", { name: "Nothing is short" })).toBeVisible();
  await expect(page.getByText("The agreement has two rates for this sale that begin on the same day: 5% and 7%. Settle which one counts first.").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Settle the rates in the agreement" }).first()).toBeVisible();
  await checkPage(page);
});
