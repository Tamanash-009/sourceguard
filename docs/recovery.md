# Source recovery and revalidation

Original archive SHA-256: `099fe015cabcbc8283b4715ca27e72baab06e7a76e1a89209a09e591465ffb54`.
The preexisting verified release directory disappeared after a cloud environment change. This is a new reconstructed revision from the verified original archive, not the lost hardened package.

Changes: reject ambiguous duplicate imports, route duplicate projects to a fresh ID, disallow remote/SVG imported previews, neutralize hostile Markdown/spreadsheet export strings, generate versioned offline shell from build output, restrict remote requests through CSP, and add regression tests. Vitest 4.1.12 and jsdom 27.4.0 replace affected old development dependencies. The final recovered revision independently passed 68 unit/component tests, 18 real browser scenarios, strict TypeScript, production export, five axe scans and a zero-known-advisory npm audit. All thirteen screenshots were freshly captured from the recovered production export. Production deploy must still be checked separately.
