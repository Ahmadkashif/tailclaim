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
| 8 | A possible penalty is kept apart from the commission | `tests/unit/engine.test.ts`, "keeps the penalty apart from the commission", and "payments that came after the end": part and full payment, on the law's day and after it, for each of the five states. `tests/api/claim.test.ts` reads the sum in the letter |
| 9 | The letter and schedule agree to the cent and are marked as a draft | `tests/api/claim.test.ts`; the browser journey reads the words inside both PDFs |
| 10 | Payments bring down what is left, and history shows who did what | The browser journey |
| 11 | One workspace never sees another's records | `tests/api/isolation.test.ts`, every route |
| 12 | Everything can be exported and deleted | `tests/api/accounts.test.ts`, and in the browser |

## Checked from a clean copy, 2026-12-31
The folder was copied without build output, installed from the lock file and run again. It was run again after the fix below. On that run the Docker build failed once, because npm had skipped a picture library download without saying so. The build now stops at that step if it happens, and a full rebuild passed.

| Check | Result |
|---|---|
| Dependency audit | 0 known problems |
| Types | no errors |
| Unit and API tests | 172 of 172 pass on 2027-01-02 |
| Browser tests, laptop and phone at 360 px, with accessibility checks | 22 of 22 pass on 2027-01-02 |
| Lighthouse, home, phone and laptop | 100 performance, accessibility, best practices and search |
| Lighthouse, pricing, method and state laws | 96 to 100 performance, 100 for the rest. Pricing on a phone scored 89 once on a busy machine, then 99, 96 and 100 |
| Home page size | 239 KB before pictures, 40 KB of pictures |
| File types: PDF, Excel, CSV, text, JPEG, PNG, WebP | the same statement is read right from each (`tests/api/claim.test.ts`) |
| Docker | builds, answers its health check, and takes the made-up statement as a PDF and as a picture |

## Limits
- **No real statement has been tried.** Every score is on pages we made up, and the same person wrote the reader and the pages. Try 10 to 20 real ones before charging money.
- No picture from a real camera has been tried.
- Five states only. The official sites of New York, California, North Carolina and New Hampshire refused our automated visits. Thirteen more, such as Illinois and Texas, did not answer. For those the claim rests on the agreement alone and says so.
- **No lawyer has read** the state summaries, the letter or the schedule.
- Rate steps go by the size of one order, not by sales over a year.
- Several shipments of one order on one day: up to five are tried in every order. With more, four orders are tried: as added, the other way round, and the payable ones first or last. That is still exact when all of them are payable, or when the steps only rise or only fall. Otherwise the sum asked for may not be the lowest one possible.
- A payment is not tied to an order. It goes first against what the law calls overdue, then against what has been due longest. The claim says so.
- Four of the five laws do not say whether commission paid late still counts towards the penalty. The app shows the lower figure, on what is still unpaid, and says to ask a lawyer. Minnesota's law counts only what is still unpaid.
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

## Fixed after the first release, 2026-12-31
The most a law may add was worked out on the full commission, even after a payment had come in. In the sample it said up to $14,215.50 when $3,238.50 was left. It now says up to $9,715.50. The letter had the same fault. A letter saved before this fix keeps its old words: make it again. The sample letter also counted an order as overdue before its day, and no longer does.

## Fixed on 2027-01-01
- Shipments of one order on the same day were counted in a random order. With rate steps, or lines without an invoice, a right order could show as short and get into the message to the principal. They now count in the order they were added. If another order makes them right, or they are right in total, nothing is asked for. Otherwise only what is short whichever came first is asked for.
- Lines of a statement with the same date were matched in a random order. They now go by their place on the statement.
- Two rates for the same customer and product could begin on the same day, and the first in the list won. Saving that is now refused. Where it was saved before, the sale is not judged or claimed until a person settles it.
- A letter keeps its words, its schedule and its sum as they were made (`tests/api/claim.test.ts`, "keeps the words and sums of a letter that was sent"). Only the claim beside it is worked out again.

## Fixed on 2027-01-02
- **Commission that was taken back counts as not received.** It was paid in October and taken back in November, and the order still said "right". Now it is short by that amount, in the list, in the message and on the claim. A line that takes money back and fits no order is shown beside the sums until someone settles it. `tests/unit/taken-back.test.ts`.
- **A name close to one with its own rate asks first.** "Fern Supply Co." was checked at the general rate although the agreement gives "Fern Supply" 7%. Now no rate is used until a person says whether they are the same. Product names work the same way. Names that share only the first word are not asked about.
- **Nothing is "owed now" before its day.** A shipped order waits under "Earned, not due yet" and the letter does not ask for it. An earlier day set by a state's law counts.
- Letters that were saved before keep their words. Make them again if one of these touches them.
- Known and not changed: an order without a product gets the general rate without a question, even when the agreement gives one product its own rate.

## Changed in the shared parts
The isolation test makes a principal where it made a note. The Docker file also copies `.npmrc` and switches off usage data from the reading library, and it checks that the picture library arrived. In `src/server/scoped.ts`, `list` can keep rows with the same value in the order they were added.

## Usage data
Next.js, the Stripe library and `onnxruntime-node` can send usage data. All three are switched off (`tests/api/usage-data.test.ts`, `tests/unit/telemetry.test.ts`).
