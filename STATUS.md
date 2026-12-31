# Status

Version 0.1, 2026-12-31. Each line of "Done means" in `docs/PRODUCT.md`, with its proof.

| # | What must be true | Proof |
|---|---|---|
| 1 | A stranger gets from sign-up to a checked statement with only their own files | `tests/e2e/journey.spec.ts`, "from sign-up to a letter", on laptop and phone |
| 2 | Commission is right to the cent for rates, steps, splits and returns | `tests/unit/engine.test.ts` |
| 3 | Each line is matched to an order or says why not, and nothing is paid twice without a flag | `tests/unit/engine.test.ts`, "does not count a line twice", "says which order a loose line may belong to" |
| 4 | Every shortfall opens the sum behind it | The browser journey |
| 5 | The list at the end follows the agreement: orders before the end, a shipping limit, quotes won later | `tests/unit/engine.test.ts`, "keeps to the shipping limit", "follows a quote that became an order" |
| 6 | An unclear order is not counted until a named person decides | `tests/api/claim.test.ts`; the browser test "a silent agreement leaves the order to the owner" |
| 7 | Deadlines and penalties only for states whose law was read at its source | `tests/unit/engine.test.ts`, one test for each of the five states, and "every law has its source" |
| 8 | A possible penalty is kept apart from the commission | `tests/unit/engine.test.ts`, "keeps the penalty apart from the commission" |
| 9 | The letter and schedule agree to the cent and are marked as a draft | `tests/api/claim.test.ts`; the browser journey reads the words inside both PDFs |
| 10 | Payments bring down what is left, and history shows who did what | The browser journey |
| 11 | One workspace never sees another's records | `tests/api/isolation.test.ts`, every route |
| 12 | Everything can be exported and deleted | `tests/api/accounts.test.ts`, and in the browser |

## Checked from a clean copy, 2026-12-31
The folder was copied without build output, installed from the lock file and run again. On the first run one browser journey failed on both screen sizes, because the test looked for a field by words that two fields share. The test was corrected and all 18 were run again on the same build.

| Check | Result |
|---|---|
| Dependency audit | 0 known problems |
| Types | no errors |
| Unit and API tests | 105 of 105 pass |
| Browser tests, laptop and phone at 360 px, with accessibility checks | 18 of 18 pass |
| Lighthouse, home, phone and laptop | 100 performance, accessibility, best practices and search |
| Lighthouse, pricing, method and state laws | 97 to 100 performance, 100 for the rest |
| Home page size | 239 KB before pictures, 40 KB of pictures |
| File types: PDF, Excel, CSV, text, JPEG, PNG, WebP | the same statement is read right from each (`tests/api/claim.test.ts`) |
| Docker | builds, answers its health check, and takes the made-up statement as a PDF and as a picture |

## Limits
- **No real statement has been tried.** Every score is on pages we made up, and the same person wrote the reader and the pages. Try 10 to 20 real ones before charging money.
- No picture from a real camera has been tried.
- Five states only. The official sites of New York, California, North Carolina and New Hampshire refused our automated visits. Thirteen more, such as Illinois and Texas, did not answer. For those the claim rests on the agreement alone and says so.
- **No lawyer has read** the state summaries, the letter or the schedule.
- Rate steps go by the size of one order, not by sales over a year.
- One page is read at a time on a server. A photo takes about 10 seconds.
- The Minnesota rule counts from the day the rep asks for the money. The app reminds the user but does not record that day.

## Before launch
- [ ] Try real statements, with the owners' consent.
- [ ] A lawyer for sales reps reads the letter, the schedule and the five summaries.
- [ ] Open Illinois, Texas, New York and California's laws by hand and add them.
- [ ] Lawyer's review of `/privacy` and `/terms`. Both are drafts.
- [ ] Trademark search for the name.
- [ ] `CONTACT_EMAIL`, `AUTH_SECRET`, `APP_URL`, `SMTP_URL` and the Stripe keys. Without Stripe keys the app takes no money and says so.
- [ ] An encrypted disk and daily backups on the server.

## Changed in the shared parts
The isolation test makes a principal where it made a note. The Docker file also copies `.npmrc` and switches off usage data from the reading library. Nothing in `src/server` was changed.

## Usage data
Next.js, the Stripe library and `onnxruntime-node` can send usage data. All three are switched off (`tests/api/usage-data.test.ts`, `tests/unit/telemetry.test.ts`).
