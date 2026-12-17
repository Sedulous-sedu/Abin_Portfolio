# Commercial AI · Two sales workflows

Built by [Abin Raj Devarajan](https://abinraj.com) for a hands-on conversation about industrial sales and ERP tools. These are independent design proposals. All customers, prices, part numbers and stock balances are invented. The companies have not commissioned or endorsed the demos.

| Workspace | Public context | Try it |
| --- | --- | --- |
| [Prism](https://sedulous-sedu.github.io/Abin_Portfolio/commercial-ai/prism/) | [Vehicle Dynamics](https://vduae.com/contact.php) accepts written requirements for a glazing and parts business. | Select Coastal Workshop, review the suggested glass reference and see why a shortage blocks the estimate. |
| [Relay](https://sedulous-sedu.github.io/Abin_Portfolio/commercial-ai/relay/) | [Ultimate Armour Works](https://armour-works.com/) describes production ERP and aftercare. | Complete Northline’s timeline, assign the follow-up, save and export a calendar reminder. Compare Bay Services for a warranty handoff. |

The open question in both cases is what happens between an unstructured enquiry and a verified entry in an existing system. Internal processes are unknown.

## Run locally

From the repository root, run the following commands with Node 22+ and Python 3.

```sh
cd public/commercial-ai
node --test test.mjs
python3 -m http.server 8080 --bind 127.0.0.1
```

Open [Prism](http://127.0.0.1:8080/prism/) or [Relay](http://127.0.0.1:8080/relay/). Both use browser modules and need HTTP. There are no runtime package installs, API keys, paid services or external model calls. Vite copies this directory into the portfolio build for GitHub Pages.

## Prism · Quotation review

Paste `Please quote 3 x GL-104, GL-211 x 4 and 4 x KT-010` for an AED 9,720 draft. Use one explicit part and quantity per line or comma-separated phrase. The parser can miss items, so compare the editable rows against the source before reserving. For missing references, BM25 ranks catalogue descriptions with a small left/right and windscreen synonym map. A match suggests wording similarity only. Staff must verify compatibility.

The engine groups duplicates and checks stock less existing holds before allowing a reservation. A reservation snapshots balances and freezes its lines until released. Amounts are integer fils. Freight and tax are excluded. Export a JSON review (prism/v1) or print a draft estimate. A blocked review carries a null quoteFils field.

The Inventory dialog exports and replaces the local snapshot using simple UTF-8 CSV. Use columns `sku,name,onHand,held,priceAED`. Use unique uppercase references like GL-104, plain product names without delimiters, whole nonnegative counts with held no greater than onHand, and positive prices to two decimal places. Release local holds before replacement.

## Relay · Enquiry handoff

A small English TF-IDF classifier compares notes to three example groups by cosine similarity. Weak or close results go to Review. Matching words explain the suggestion. The score is a heuristic, with no real-world validation. Patterns extract email, quantities, market, timeline and order reference. Users can change every suggested field.

Try `Please quote 3 SUVs. Market: UAE. Within 6 weeks. team@fleet.example` or `Warranty repair for order SO-551. desk@bay.example`. Duplicate email flags are advisory. Qualification or handoff requires a named owner and the route’s required fields. The queue uses UAE calendar dates. Open Pipeline report to review stage counts, sources and workload. Export saved records as JSON (relay/v1) and all-day follow-ups as iCalendar files. Activities record edits and notes. Replies are editable drafts and never sent.

## Scope and validation

Use fictional data in one tab. Data persists in unencrypted localStorage on this origin. Other scripts on the same origin may access it. Reset demo restores samples in the current workspace. Exports remain on disk. There is no shared backend, live ERP write, account authentication, stock locking between users or automatic email. Use the machine-readable exports as examples for an integration discussion.

In a pilot, compare clarification cycles and time to a verified estimate for Prism. For Relay, compare routing corrections and overdue follow-ups against a manually reviewed baseline. Before production, verify permissions and ERP contracts, implement authenticated server-side transactions and audit logging, and evaluate classification against labelled enquiries with appropriate data safeguards.
