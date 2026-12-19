# Implementation Command Center

[Open the live demo](https://jzahm.github.io/implementation-command-center/)

An independent implementation management demo by Julia Zahm. Six fictional clients share one delivery team. The demo answers three questions. Which launches need attention today? What is holding them up? Who can unblock the next step?

**Use fictional data only.** Edits stay in this browser. No sign-in, uploads, backend, real notifications or employer records. [Review the acceptance evidence](QA-REPORT.md).

## Run locally

Use Node 26 and npm. The lockfile fixes transitive versions.

```sh
npm ci
npm run dev
# In a second terminal
npm test
npm run build
npx playwright install firefox webkit
npm run demo
# Run the same web scenarios on the published release in isolated contexts
ICC_LIVE=1 npm run demo
```

Browser checks also require installed Google Chrome. Playwright serves the production build on localhost port 4187. For manual review use `npm run preview`. Build outputs are a relative-path static site in `dist/` and a standalone `Command-Center.html`. Prefer HTTP for persistence because local file storage varies by browser. GitHub Pages serves main from docs. After tests and build, replace docs with the contents of dist and include .nojekyll before committing.

## Reproduce the scenario

Reset the demo and confirm. On December 18, 2026, five active projects include **one Blocked, one At risk, two On track and one Not assessed**. Two tasks are overdue. Three launches fall between December 18 and 25 inclusive. The five queue entries are events requiring attention, so one project may appear more than once.

|Client|Completion|Why it matters|
|---|---:|---|
|Horizon Learning|100%|Ready, awaiting an explicit launch decision|
|Juniper Logistics|33%|Missing driver IDs block a required import|
|Meridian Works|50%|Payroll mapping approval is overdue|
|Cedarline Foods|67%|Future work can wait for a prerequisite without triggering a warning|
|Brookfield Creative|0%|No required tasks yet|
|Northstar Manufacturing|100%|Already launched, visible in Closed|

1. Open **Approve payroll mapping** from the queue. Log a follow-up with a fictional note. Activity shows the third follow-up and simulated manager escalation in one entry. A fourth follow-up adds only a note.
2. Open **Missing driver IDs**. Try completing the import, cancel the rejected edit, then use **View blockers** to resolve the issue with a reason. The import remains in progress. Complete it in Work plan to reach 50%. Inspect the route validation task it unlocks.
3. On Horizon Learning, confirm **Mark launched**. Find the project in Closed and reopen it. The activity trail remains.
4. Set the scenario to December 28. Cedarline and Brookfield are the two upcoming launches. Reset to return to the starting state.

## Architecture and trade-offs

- **React and TypeScript** render the same validated store across portfolio, project and history views. Vite packages assets locally. The inline build reuses the Data Validation Studio packaging approach. No API keys or remote fonts are needed.
- **model.ts and fixture.ts** define stable IDs and deterministic nested records. A project owns ordered milestones, tasks and issues. Nesting sets project membership. Empty resolution means open. The fixed owner directory has four fictional roles. ISO dates represent New York business days. ISO comparisons and explicit Gregorian calendar arithmetic preserve the same dates in every device time zone. The scenario clock is independent of the audit timestamp.
- **domain.ts** derives progress, phase, readiness, queue and risk from current facts. A required task blocked at its own or its milestone deadline, or directly affected by a high issue, takes precedence over deadline risk. Overdue required work, unfinished required work inside the launch window and missed launches trigger risk. Otherwise assessed projects are on track. Without required tasks, a missed launch still triggers risk. Readiness requires required work, all of it finished, and no high issue anywhere. An optional high issue can therefore prevent readiness independently of health.
- **Graph integrity** uses depth-first traversal with visiting and visited sets. Each edge points to a prerequisite within the project. Missing references, cycles and invalid completions fail validation. Reopen completed downstream tasks first. Rejected prerequisite reopenings are logged without changing work. A completed task starts a fresh follow-up episode when reopened. Sequence three carries the sole escalation flag for that episode.
- **editor.tsx and storage.ts** stage edits on a copy, validate the whole graph and save a schema-v1 snapshot under icc.demo before rendering the change. Invalid snapshots expose recovery. Reset replaces only that key. Limits are 50 projects and 100 tasks per project. Full validation and linear history scans suit a small demo. Browser quota and concurrent tabs limit this design. Use one tab. Storage is unencrypted and editable by the browser user.
- **ui.tsx and detail.tsx** separate overview and drill-down. Filters scope the table while totals and queue retain the active portfolio context. Timeline entries are planned dates only. There are no duration estimates, scheduling engine, permissions or production service guarantees.
