# Acceptance review

December 18, 2026 · Synthetic fixture · macOS · Node 26.15.0

**Local production build succeeded.** Seven Node test groups passed. Playwright recorded 28 passes and two deliberate skips. Nine hosted-build scenarios ran in Chrome, Playwright Firefox and WebKit. Only Chrome ran the additional standalone file check. Vite warned about Lucide client directives in a client-only bundle. The rendered icons and interactions worked in the tested flows.

|Criteria|Evidence and scope|
|---|---|
|AC01–02|Unit totals and queue count. Browser search, health, phase, owner, clear filters and unresolved sort. Initial table ordered by launch date.|
|AC03|Malformed owner, milestone, dependency, date and title rejected. Browser creates and edits projects, tasks and issues. Refresh retains progress.|
|AC04–05|Juniper blocks completion, accepts resolution and then reaches 50%. Unit checks cover milestone completion and readiness. Queue derivation checked at baseline.|
|AC06–07|Self, cross-project and cyclic edges rejected. Browser attempts cycle and prerequisite reopening, checks rejection log and removes a link.|
|AC08–09|Leap year, year end, exact due date, inclusive seven-day boundary, milestone and high issue precedence, health counts.|
|AC10–11|Empty and optional-only projects fail launch. Optional high issue gates readiness. Resolution preserves unfinished status and records the reason.|
|AC12|Third and fourth follow-ups produce one escalation. Domain tests reject completed follow-ups and verify fresh count after reopening.|
|AC13–14|Launch disabled before readiness, cancel and confirm, closed list, reopening, archiving and scenario change exercised. Date edits change settings only by code inspection.|
|AC15|Malformed JSON recovery, version rejection, reset cancellation and confirmed restore.|
|AC16|Keyboard focus, Enter, Tab and Escape exercised. 375 CSS pixel width checked through task editing. Chrome axe scan of the starting dashboard returned no violations.|
|AC17|Build requires no service credentials. Playwright observed no page requests during simulated follow-up and reset. Production CSP disables connections.|

## Issues found and retested

The original browser suite expected one December 28 upcoming launch and missed December 31. Corrected to two. Explicit form labels and targeted selectors resolved automation timeouts. A hidden table duplicate caused the project edit assertion to select the wrong element. Scoped it to the heading. Added a visually hidden name to the empty navigation header flagged by axe. Rebuilt and reran the suite after corrections.

## Limits

The test evidence covers the listed flows. Native Safari, Edge, physical devices, screen readers, full WCAG conformance, quota exhaustion, concurrent edits and worst-case data volumes remain unverified. Playwright WebKit is separate from Safari. No production readiness, adoption or operational impact is inferred. See the [walkthrough](README.md#reproduce-the-scenario) for repeatable review.
