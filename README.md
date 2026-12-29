# SourceGuard

**A local-first checklist for reviewing the sources behind every claim in a document.**

**[Open the live SourceGuard app](https://sourceguard-kappa.vercel.app/)** · [Test evidence](docs/test-evidence.md)

You type each claim. You link the source that is supposed to back it. You attach the evidence by hand: a URL, a quote, a screenshot, a page number. SourceGuard flags the claims with no source, the claims whose sources disagree, and the claims where nobody attached anything. Then it exports a report that says plainly what is backed and what is not.

It does not verify anything. There is no model, no link checking, no source scoring, and no setting that turns any of that on. It records and exposes; it does not pretend to verify.

## App preview

![The SourceGuard workspace with a sample review open](screenshots/03-workspace-overview.png)

*Actual workspace screenshot using a fictional eight-claim review.*

- **Stack:** Next.js 16 App Router, React 19, TypeScript strict, static export
- **Where it runs:** entirely in the browser. No backend, no database server, no API keys, no paid services, no third-party scripts
- **Storage:** IndexedDB in your own browser. Installable PWA that reloads offline
- **Verified recovery tests:** 68/68 unit/component tests and 18/18 browser tests, including five axe scans (no serious/critical flagged), strict typecheck, production build and npm audit (0 known advisories at check). [Actual test output](docs/test-output)
- **Live demo:** [Open SourceGuard](https://sourceguard-kappa.vercel.app/) · [GitHub repository](https://github.com/Tamanash-009/sourceguard). Recovered and independently revalidated source release.

---

## The problem it is for

Every draft that carries numbers has the same failure at the end: three sentences nobody can trace, and two sources that quietly disagree. The usual tools do not catch it.

- A **reference manager** (Zotero) stores the bibliography. It does not know which sentence a source is supposed to support, or whether anyone ever opened it.
- An **AI citation tool** (scite, Consensus) tells you what the literature says about a claim. That is a different job, it needs a network and an account, and its answer is a judgement you then have to trust.
- A **spreadsheet** holds the same rows, but it will not flag a gap, and it will not tell the next person what is still open.

SourceGuard takes the least glamorous position available: it is a ledger. The reviewer is the only source of judgement in the app. What SourceGuard adds is structure, arithmetic and an honest export.

## Who it is for

| Audience | What to do with SourceGuard |
| --- | --- |
| Students and researchers | Trace claims in an assignment or literature review to manually checked passages and page numbers. |
| Editors, writers and analysts | Identify unsupported statements, contradictory sources and gaps before a draft is published. |
| Reviewers and project teams | Hand over an explicit ledger of evidence, decisions and unresolved questions. |

## Try a complete review

1. Open the live app and choose the synthetic sample or create a new review.
2. Add a claim and its source record, then attach a quote, locator or file evidence.
3. Mark whether each source supports, conflicts with or is unclear about the claim after you inspect it yourself.
4. Review the automatically calculated record gaps; record a decision and export Markdown, CSV or JSON for review or backup.

SourceGuard flags what is missing from the ledger. It does not visit sources, determine source credibility or verify whether a claim is true.

## What it does

1. **Claims, typed by you.** No extraction, no import of a document, no guessing. Paste the sentence as it appears.
2. **A source library** per review: title, URL (optional), publisher, kind, publication date, the date you last checked it, a note.
3. **Evidence attached to a source**: a quote you copied, a locator such as "Table 4, note b", and files. An attached file gets a SHA-256 of the exact bytes you selected, computed in the browser; only a downscaled preview is kept.
4. **A relation per link**, marked by you: supports, contradicts, unclear. The conflict flag is the count of those marks, not a judgement.
5. **Review states and decisions** per claim: not reviewed, accepted, needs work, cannot verify, plus a written decision and note.
6. **An append-only trail** of what changed and when, so a handover can be checked.
7. **An evidence report** as Markdown, CSV, JSON or print, built from one shared model so the page and the file agree.

## What it deliberately does not do

| Not done | Why |
| --- | --- |
| Open, fetch, archive or screenshot a link | A URL is text a reviewer typed. Fetching it would make the app a witness it is not. |
| Extract claims from a document | Deciding what counts as a claim is the reviewer's job. |
| Score, rank or grade a source | Any score would be an opinion dressed as a measurement. |
| Detect that two sources disagree | You mark each source. The flag is the count of your marks. |
| Check that a quote is accurate | Compare the quote with the source yourself. |
| Call anything "verified" | Nothing here establishes that a claim is true. |
| Send anything anywhere | No account, no server, no analytics, no third-party request. |

The app says this on the landing page, in the report, and on the [`/method`](src/app/method/page.tsx) page, in the same words each time.

## How each flag is derived

All flags are pure functions in [`src/domain/analysis.ts`](src/domain/analysis.ts) over values a person entered.

| Flag | Shown when |
| --- | --- |
| No source | The claim has no linked source. |
| Missing source record | A link points at a source that is no longer in the library. |
| Evidence not attached | A source is linked but no quote, locator or file exists for it. |
| Sources conflict | At least one link is marked supporting and at least one contradicting. |
| Only contradicted | Every linked source is marked contradicting. |
| Relationship unclear | Sources are linked but none is marked supporting or contradicting. |
| Source check is stale | Every linked source was last checked more than 180 days ago, or has no check date. |

A claim counts as **backed** when it has a linked source, at least one attached quote, locator or file, and no conflict, contradiction-only, unclear-only, missing-evidence or dangling-source flag. "Backed" describes the record. It is not a finding that the claim is true, and the report says so in the same paragraph.

## Closest existing products, and where this differs

Checked on 29 December 2026 by reading each product's own pages. No pricing claim is made here because prices change; the point of comparison is what the tool does.

| Product | What it actually does | Where SourceGuard differs |
| --- | --- | --- |
| [a2z.tools Claim Source Mapper](https://a2z.tools/claim-source-mapper) — the closest thing found | A browser page where you paste a draft and a list of sources. It **finds checkable claims automatically**, links them to sources by citation markers, **classifies** each as primary-backed, weakly supported or unsupported, and downloads a CSV checklist. | SourceGuard does no extraction and no classification: you type each claim and mark each relation yourself. SourceGuard also keeps a persistent project with a source library, a per-claim decision, an append-only trail, multi-source conflict flags, attached files with hashes, and an installable offline app. Claim Source Mapper is a one-shot paste-and-export page. |
| [Zotero](https://www.zotero.org/support/quick_start_guide) | A reference manager: collects, stores, annotates and cites bibliographic items. | Zotero works at the reference level, not the claim level. It has no concept of "this sentence is supposed to be backed by this source", no missing-source flag, no conflict record, and no reviewer sign-off ledger. |
| [scite](https://help.scite.ai/en-us/article/how-does-scite-work-1hxafk4/) | Builds a citation-statement index from full-text publisher agreements and shows whether later work supports or contrasts a paper. | scite judges citation context from a licensed corpus. SourceGuard never judges: the supports/contradicts marks are the reviewer's. scite also needs an account and a network; SourceGuard works offline with no account. |
| [Consensus](https://docs.consensus.app/core-features/citation-grounding) | An AI answer engine that grounds each claim in a paper and shows the supporting passage. | Consensus answers questions about the literature. SourceGuard does not answer anything; it checks a document you already wrote against sources you already have. Different task, different authority model: there is no model in SourceGuard. |
| **ProofPack** (a sibling project in the same sprint: [live demo](https://proofpack-one.vercel.app/)) | Local-first evidence packs for a portfolio: claims about your own project work, with proof attached, for a recruiter or judge. | Same local-first instinct, different subject. ProofPack assembles a presentation of your own work; SourceGuard reviews someone else's draft claim by claim, with per-source relations, conflict flags and a reviewer decision. They share no code and no data model. |
| A shared spreadsheet or a Notion table | Flexible, familiar, and where most teams actually do this today. | A spreadsheet will not flag a claim with no source, will not count conflicting marks, will not keep an append-only trail, and cannot be installed or used offline as a checklist. It also travels as a file with no schema, so the next person has to guess what a column meant. |

**The honest summary of the gap:** the "paste a draft, map it to sources" idea exists (Claim Source Mapper). SourceGuard's difference is not a cleverer algorithm — it is the opposite of one. It is a persistent, reviewable ledger where every judgement is attributed to a person, the app refuses to make any itself, and the export is explicit about the limits. If you want automatic classification, Claim Source Mapper is a better fit and this README should not pretend otherwise.

## Screens

| | |
| --- | --- |
| ![Landing page, empty](screenshots/01-dashboard-empty.png) | ![Landing page with a review](screenshots/02-dashboard-sample.png) |
| Empty state with the flag legend and the limits, stated up front | Reviews live on the device, with claim, backed and flag counts |
| ![Workspace](screenshots/03-workspace-overview.png) | ![Claim dialog](screenshots/05-claim-dialog-conflict.png) |
| Coverage meter, filter chips, claim list with flags and source counts | The claim dialog: status, sources, relation, quote, locator, file attach |
| ![Report](screenshots/07-report-summary.png) | ![Conflicts in the report](screenshots/08-report-conflicts.png) |
| The report leads with what it does not establish | Conflicts are listed with the reviewer's decision, or the absence of one |
| ![Mobile workspace](screenshots/10-mobile-workspace.png) | ![Mobile claim dialog](screenshots/11-mobile-claim-dialog.png) |
| Phone layout, sticky action bar | The same dialog on a phone, full-height and keyboard-operable |

Also captured: [filtered view](screenshots/06-filter-no-source.png), [method page](screenshots/09-method.png), [mobile report](screenshots/12-mobile-report.png), and [the app reloaded with the network off](screenshots/13-offline-reload.png).

## Architecture

![SourceGuard architecture: routes, state, domain rules, storage and exports](docs/architecture.png)

Rendered: [`docs/architecture.png`](docs/architecture.png). Source: [`docs/architecture.svg`](docs/architecture.svg).

```
src/
  app/                 App Router routes: /, /workspace, /report, /method, not-found
  components/          UI: shell pieces, claim card and dialog, source dialog, report view
  domain/              Pure TypeScript: types, flags and summary, reducer, report, sample data
  state/AppProvider    React context: load status, error, notices, dispatch, persistence
  storage/store.ts     ProjectStore interface → IndexedDB in the app, memory in tests
  lib/                 File hashing and downscaling, download helper
public/                Manifest, service worker, icons
e2e/                   Playwright: user flows, axe accessibility scans, screenshot capture
tests/                 Vitest: unit tests for the domain, component tests for the UI
docs/                  Architecture diagram, test evidence, captured test output
```

Decisions worth naming:

- **One report model, three exports.** `buildReport()` produces the model; the page, the Markdown, the CSV and the JSON all read it. A test asserts the same limits appear in both the page text and the Markdown.
- **The storage adapter is an interface.** The app uses IndexedDB; tests use an in-memory implementation of the same interface, so the reducer and UI tests never touch a real database. One test does exercise the real IndexedDB adapter through `fake-indexeddb`.
- **Import is validating, not trusting.** `parseProjectFile()` rejects a wrong schema version, drops entries with no text, drops links to sources that are not in the file, and falls back to safe enum values, reporting each repair as a warning. Duplicate record IDs are rejected as ambiguous, duplicate projects get a new ID, and imported remote/SVG previews are removed.
- **CSV cells are neutralised.** A cell beginning (even after whitespace) with `=`, `+`, `-` or `@` is prefixed with an apostrophe so a spreadsheet cannot execute it. There is a test for it.
- **Static export, not a server.** `output: "export"` produces plain files. The only server in this repository is a 60-line static file server used by the tests and by `npm run serve`.

## Privacy, offline and install

- All state lives in IndexedDB under the database name `sourceguard`, in one record. Clearing site data deletes the reviews, which is why the project JSON export exists.
- Attached files: the SHA-256 of the original bytes plus a downscaled JPEG preview (max 900px). The original file is not kept.
- `scripts/build-shell.mjs` writes a build-versioned shell manifest into the service worker from the actual static output. The worker caches same-origin shell files and canonical route fallbacks, and never fetches a recorded source URL. A browser test loads the sample review, sets the browser offline, reloads, and asserts the review is still there.
- `public/manifest.webmanifest` plus PNG icons (including a maskable one) make the build installable. The app registers the service worker in production builds only, so development is never served stale.
- No font is loaded from a CDN; the type is the system serif and sans stacks. No analytics, no third-party script, no `connect-src` to anywhere.

## Accessibility

Tested, not asserted:

- `@axe-core/playwright` scans five screens (dashboard, workspace, claim dialog, report, method) against the WCAG 2.0/2.1 A and AA rule sets and fails on any serious or critical violation. Two real contrast failures were found this way and fixed.
- Dialogs are `aria-modal`, trap Tab and Shift+Tab, close on Escape and restore focus to the trigger; a browser test asserts the focus return.
- The coverage meter is a `role="meter"` with `aria-valuenow` and a spelled-out `aria-valuetext`.
- Flags carry text, not colour alone. `prefers-reduced-motion` removes animation. `forced-colors` mode keeps borders on flags, pills and buttons.
- Not verified: real screen-reader runs (NVDA, VoiceOver), zoom beyond 200%, and high-contrast OS themes. Those are listed as unverified below rather than claimed.

## Run locally

Requires Node.js 22 or 24 and npm. No account, environment file, database, model key or paid service is required.

```bash
git clone https://github.com/Tamanash-009/sourceguard.git
cd sourceguard
npm ci
npm run dev
```

For an installable/offline production build, run `npm run build` then `npm run serve`. Open the printed local address. Browser tests use Chromium; set `CHROME_PATH` to a compatible installed executable when needed.

## Tests

```bash
npm run typecheck     # tsc --noEmit, strict
npm test              # 68 unit and component tests (Vitest + Testing Library + jsdom)
npm run build         # static export to out/
npm run test:e2e      # 18 Playwright tests against the built app, incl. axe and screenshots
npm run serve         # serve out/ on http://127.0.0.1:4321
```

What is covered:

- **Flags and summary** (15 tests): every flag rule, including the stale window, an attached file counting as evidence, and dangling links.
- **Report and exports** (11 tests): claim numbering, conflict and gap separation, the limits section, CSV escaping and formula neutralisation, JSON round-trip, file naming.
- **Reducer and import** (19 tests): create, link, unlink, status timestamps, removing a source clearing its links, trail bounding, per-project isolation, and six import validation cases.
- **Storage** (5 tests): memory adapter round-trip, real IndexedDB adapter across two instances, most-recent-write wins.
- **Sample data** (4 tests): labelled synthetic, every URL on `example.org`, every flag state present, hashes recorded.
- **Components** (9 tests): dialog focus and Escape, meter ARIA, empty state, sample load, create review, claim validation, save with a link and quote, conflict warning, missing-evidence hint, status change.
- **Browser flows** (12 tests): landing, sample load, a claim going from "no source" to backed, a conflict raised and reported, Markdown export contents, offline reload, phone layout without horizontal overflow, keyboard operation, filters and the empty filter state; duplicate import safely opens the new copy, unsafe remote previews make no external request, first-visit offline report works, and real CSV/JSON downloads preserve file hash evidence.
- **Accessibility** (5 tests): axe scans of five screens.

Evidence is kept rather than summarised: [`docs/test-output/`](docs/test-output) holds the raw console output of the typecheck, the unit suite, the browser suite and the build, and [`docs/test-evidence.md`](docs/test-evidence.md) records the counts and what each run proves.

## Synthetic data only

The demonstration review, "Rooftop solar pilot: claim review (sample)", is invented. Every organisation (Helio Municipal Utility, Kestrel Analytics, Northwind Grid Labs), every person, every figure, every quote and every attachment in it was written for this app. All URLs point at `example.org`, which is reserved for documentation. The sample is labelled "Sample" in the UI, its attachment is labelled "Sample", and its trail entry says the names and figures are invented.

No real document, dataset, person or organisation is used anywhere in this repository.

## Known limitations and what is unverified

- **Deployment verification.** [Public production](https://sourceguard-kappa.vercel.app/) was confirmed READY, signed-out HTTPS returned all 38 service-worker shell paths successfully, and the live browser loaded the synthetic eight-claim review, rendered its evidence report, downloaded the Markdown file and retained the review after reload. Offline mode was independently exercised against the production export locally; actual network-off mode was not simulated on the hosted origin.
- **No import from a document.** Claims are typed or pasted one at a time. A bulk paste is not implemented.
- **No cross-device sync.** By design, but it means the project JSON is the only way to move a review.
- **Attachment previews are lossy.** Images are downscaled; PDFs and text files are recorded by name, size and hash with no preview.
- **No PDF export of its own.** "Print" uses the browser's print-to-PDF with a print stylesheet; that output was not inspected page by page.
- **Screen readers were not run.** axe catches a class of problems, not all of them. VoiceOver and NVDA were not exercised.
- **Safari and Firefox were not tested.** The recovered revision is tested in one headless Chromium build via Playwright. IndexedDB and service worker behaviour in Safari, especially in private windows, is unverified.
- **The 180-day stale window is a fixed rule**, not a preference, and it is a nudge rather than a claim that a source changed.
- **The competitor comparison is a reading of public product pages on 29 December 2026**, not a hands-on trial of each tool's paid tier.

## Licence

No licence file is included. The source is provided for review; do not redistribute it as your own work.
