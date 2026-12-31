# How well it reads a statement

All pages here are made up. Amounts, names and numbers are random. The reader and the layouts had the same author, so real statements will be harder.

A line has seven things: order, invoice, customer, date, sales, rate and commission. "Money" means sales and commission are both right. The simple way gives each column the meaning of its heading. TailClaim starts there too, then tries columns until sales times rate comes to the commission.

Three layouts were used while building. Two more groups of three were written later, and each was scored once with the reader frozen, on 100 pages of each layout. After its first score a group was used to improve the reader, so later scores on it are not a fair test.

| Layout | Lines | TailClaim money | Simple money | TailClaim everything | Simple everything |
|---|---|---|---|---|---|
| narrow (group 1) | 1,049 | 1,049 | 0 | 0 | 0 |
| swapped (group 1) | 1,029 | 1,029 | 0 | 0 | 0 |
| norate (group 1) | 1,069 | 1,069 | 1,069 | 1,069 | 1,069 |
| codes (group 2) | 1,096 | 1,096 | 1 | 1,096 | 0 |
| dollars (group 2) | 1,085 | 1,085 | 1,085 | 0 | 0 |
| blocks (group 2) | 960 | 960 | 960 | 960 | 960 |

## What went wrong
- narrow: the date heading "Ship Dt" was not known. On 41 lines the page prints a rate of 3.75 as 3.8, so the exact rate is not on the page at all.
- swapped and dollars: the invoice number stood under "Reference" or "Ticket", which the reader did not know.
- norate and blocks: a total row was read as one more line on every page. The printed total then does not match, and the page asks the person to look.
- norate prints no rate, so the sums cannot prove the columns. The product says "please look at each one" on all of these pages.

After fixes, 30 pages of each layout read fully right, except the rounded rates on narrow.

## Pictures
`tests/made/photos.ts` makes a rough picture of a page: turned up to 2 degrees, uneven light, a slight blur and JPEG. Six pages of each of the nine layouts, one run. By then the layouts had been used to improve the reader, so this tests reading the picture, not an unknown layout.

| | |
|---|---|
| Pages | 54, none refused |
| Sales and commission right | 530 of 530 lines |
| Everything right | 528 of 530. Two rates were wrong, both on the "narrow" layout, which prints rounded rates |
| Pages where the app asked for a closer look at the columns | 6, all of "norate", as intended |
| Time | 10.2 seconds a page, on a computer that was busy with other work |

No picture came from a real camera. Creases, shadows, steep angles and low light were not tried.

## Not measured
- Real statements.
- How often a small agency is paid short. We make no claim about that anywhere.
