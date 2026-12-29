# Test evidence

The recovered release was independently revalidated on 29 December 2026 (Asia/Kolkata), using the corrected lockfile and local Chromium 158. The earlier verified release directory could not be recovered byte-for-byte; this is a new revision from the independently hash-verified original archive. The raw console output is in [`test-output/`](test-output).

| Run | Command | Result | Output |
| --- | --- | --- | --- |
| Type check | `npx tsc --noEmit` | exit 0, no errors, `strict: true` | [typecheck.txt](test-output/typecheck.txt) |
| Unit and component tests | `npx vitest run` | **68 passed / 68**, 8 files | [vitest.txt](test-output/vitest.txt) |
| Production build | `npm run build` | compiled, TypeScript checked, 5 static routes exported | [build.txt](test-output/build.txt) |
| Browser tests | `npx playwright test` | **18 passed / 18** | [playwright.txt](test-output/playwright.txt) |

## What the browser run covers

Twelve flow tests against the built static export served by `scripts/serve.mjs`:

1. The landing page explains the tool, shows the empty state and states the limits.
2. The sample review loads with a meter value, the source library and eight claims.
3. A new claim starts flagged "No source"; adding a source, a relation and a quote clears the flag. This exercises create review → add claim → add source → link → quote → save.
4. A conflict between a vendor deck and an audit is flagged, a decision is recorded, and the report shows both.
5. The Markdown export downloads, and its contents are read back from disk: it contains the limits section, the closing honesty line and the ledger header.
6. Offline: the service worker takes control, the browser goes offline, the page reloads, and the review with all eight claims is still there.
7. At 390×844 the document does not scroll sideways (`scrollWidth <= clientWidth + 1`) and the sticky action bar is visible.
8. Keyboard: Enter opens the claim dialog, Escape closes it, and focus returns to the trigger.
9. Filters narrow the list, a search with no match shows the "Nothing matches this filter" state, and clearing restores all eight claims.
10. Importing the same project twice opens the independent copy rather than the older review. An imported external attachment preview is dropped and no request to the remote host is observed.
11. After the first visit, a previously unvisited offline report route loads the correct route shell.
12. The built app downloads actual CSV and JSON; the test reads both files and recalculates the SHA-256 of a synthetic attached text file independently, matching the exported attachment hash and byte length.

Five accessibility tests run axe against the WCAG 2.0/2.1 A and AA tags on the dashboard, workspace, claim dialog, report and method page, failing on any serious or critical violation. The original archive builder identified and fixed two contrast problems. The recovered revision independently passes all five current serious/critical scans.

The screenshot scenario drives the final built app and successfully rewrites all 13 images in [`../screenshots/`](../screenshots), including the offline reload.

The final npm advisory report has zero currently known vulnerabilities, after upgrading Vitest to 4.1.12 and jsdom to 27.4.0. [Audit metadata](test-output/audit.json). This is a point-in-time scan, not a security certification.

The production output service worker was generated with all 38 same-origin static shell paths. The offline browser tests exercised the initially unvisited route and populated reload.

## What these tests do not prove

- They run in one Chromium build. Safari and Firefox are untested.
- axe is a rule checker, not a screen-reader run.
- The tests exercise the flows above, not every path: source editing, attachment removal, import of a malformed file in the browser, and printing were exercised only by unit tests or not at all.
- Passing tests say the code does what the tests describe. They say nothing about whether a reviewer's judgement in the app is correct.
