# TailClaim

Check commission statements against your own orders, and list what is still owed when a principal ends the line.

It is for independent manufacturers' reps: small sales agencies that sell for several manufacturers and are paid by commission. It is not for employees.

![A claim, with orders on a wall planner and a red tape on the last day](docs/screenshots/claim.png)

## Run it
You need Node 24.

```
npm install
npm run dev
```
Open http://127.0.0.1:5238 and press "Try it with sample data". `npm run seed` makes an account with sample data and prints its password.

With Docker: `docker compose up --build`, then open the same address.

For a real server, copy `.env.example` to `.env` and read the notes in it.

| Command | What it does |
|---|---|
| `npm test` | Unit and API tests |
| `PW_CHANNEL=chrome npm run test:e2e` | Browser tests on laptop and phone sizes |
| `npm run typecheck` | Types |
| `npm run backup` | Copies the database, files and the made secret to `backups/` |
| `npm run outbox` | Shows messages that were not emailed because no mail server is set |

`/api/health` says whether the app is up. Database changes run by themselves at start.

**To restore:** stop the app, put the files from the backup folder into the data folder and start again.

## What it does
1. You enter what the agreement says: rates, your part, when commission is earned and paid, and what happens to orders after the end.
2. You paste your orders, or add a file.
3. You add each statement as a PDF, spreadsheet, scan or photo, and correct what was read.
4. It shows what is short or missing, with the sum behind each amount and a message you can copy.
5. When the line ends, it sorts every unpaid order: owed, not yet earned, left out, or for you to decide.
6. It makes a letter and a schedule, marked as a draft for a lawyer, and counts payments as they come. What the state's law may add is worked out only on what is still unpaid.

## How well does it read statements?
**All of this was measured on pages we made up. The person who wrote the pages also wrote the reader, so real statements will be harder.** No real statement has been tried yet.

We made two groups of three new layouts, 100 pages of each. Each group was scored once before it was used to improve the reader. The simple way gives each column the meaning of its heading.

| New layouts | TailClaim, sales and commission right | Simple way | TailClaim, all seven things right | Simple way |
|---|---|---|---|---|
| First group | **3,147 of 3,147 lines** | 1,069 | 1,069 | 1,069 |
| Second group | **3,141 of 3,141 lines** | 2,046 | 2,056 | 960 |

The money was right on every line. On three of the six layouts a date, invoice number or rate was missed, and two got one extra line on each page from a total. Those faults are fixed, but a layout unlike these can still go wrong. That is why a person checks every statement before it counts.

**Pictures.** We turned 54 of these pages into rough pictures: tilted, unevenly lit and slightly blurred. Sales and commission were right on all 530 lines, and everything was right on 528. That is one run, on layouts the reader already knew by then. No picture came from a real camera, and a creased page or a shadow will be harder. A page took about 10 seconds on a busy computer.

Details are in `docs/MEASUREMENTS.md`.

## Whose law?
Arizona, Kansas, Maryland, Minnesota and South Carolina. We read each law on the state's own website on 2026-12-31. The summaries are in `src/engine/law.ts` with their links. A law is used only after a person confirms each condition. For every other state the claim rests on the agreement alone and says so. No lawyer has reviewed any of it.

## What it does not do
- Read an agreement by itself, or decide what unclear words mean.
- Say that a principal must pay, or whether to sue.
- Send anything to a principal.
- Follow rate steps that count sales over a whole year. Steps go by the size of one order.
- Read handwriting, or old `.xls` files.

## How records are kept
- Every read and write is held to one workspace. Tests try to cross that line on every route.
- Statements are read on this server and sent to no other company. `onnxruntime-node`, which runs the picture reader, can send usage data to Microsoft. It is switched off before the library loads, and a test fails if that stops being true.
- Statements and orders are plain in the data folder. **Encrypt the server's disk.**
- Passwords are hashed. Changes from other websites are refused. Sign-in attempts are limited. Uploads are checked by their contents, not their names.
- A person can export or delete everything. Sample workspaces go after 24 hours.

## Folders
`src/engine` holds the sums, the matching, the state laws and the reader, with no web framework in it. `src/product` connects it to the database. `src/server` is accounts, workspaces, files and billing. `docs/PRODUCT.md` says what the product must do, and `STATUS.md` shows the proof.

## Licence

Copyright (c) 2026 Ahmad Kashif. AGPL-3.0, see `LICENSE`: if you host a changed version for others, you must share your changes. Fonts, data and packages by others keep their own licences, listed in `DATA_LICENSES.md`.
