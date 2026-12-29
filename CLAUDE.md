# UI Automation Playground — project rules

A public website for practicing UI test automation (Playwright and others), built by a team of AI agents.
Design: `docs/specs/2026-12-16-ui-automation-playground-design.md`. Read it before your first task.

## Commands

| Command               | What it does                                                                                                                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`         | Dev server at http://localhost:5173/ui-automation-playground/                                                                                                                               |
| `npm run build`       | Typecheck + production build into `dist/` (plus one `.html` per route and `404.html`)                                                                                                       |
| `npm run lint`        | oxlint                                                                                                                                                                                      |
| `npm run typecheck`   | TypeScript, whole project                                                                                                                                                                   |
| `npm run check:tests` | Project rules for tests that a linter can't check (`scripts/check-tests.mjs`)                                                                                                               |
| `npm run check:hooks` | Checks that the agent guards in `.claude/hooks/` block and allow what they should (`scripts/check-hooks.mjs`)                                                                               |
| `npm run verify`      | All of CI's checks in one command: lint, format, typecheck, `check:tests`, `check:hooks`, `test:e2e`                                                                                        |
| `npm run serve:pages` | Serve `dist/` like GitHub Pages (real 404s); `-- --port <n>`, default 4173                                                                                                                  |
| `npm run test:e2e`    | Playwright against the production build (`serve:pages`) on `$E2E_PORT`, default 4173. Each parallel worktree session gets its own port at launch: `E2E_PORT=4174 claude`; agents inherit it |
| `npm run format`      | Prettier                                                                                                                                                                                    |

## Structure

- `src/routes.tsx` — the single list of pages. Router and sidebar are both built from it.
- `src/pages/<group>/<page>/index.tsx` — one folder per page.
- `src/layout/` — header, sidebar, theme toggle. `src/components/` — shared pieces.
- `tests/e2e/<page>.spec.ts` — e2e tests, one file per page. `shell.spec.ts` covers the layout.
- `.claude/agents/` — agent roles. `.claude/hooks/` — automatic checks.

## How a task runs

1. **page-builder** builds the page.
2. **test-writer** writes tests for it blind (browser only, no `src/`).
3. If test-writer reports testability findings → back to page-builder. Back to test-writer with every testability fix and change page-builder listed, findings or not; it adds or updates a test that relies on each.
4. **reviewer** reviews the branch. Blockers → fix → review again.
5. Open a PR using `.github/pull_request_template.md` as the report.
6. Mistakes worth remembering → **rules-keeper** adds a rule below.

Bug fix (rule 18): **test-writer** first writes a test that fails because of the bug, then the usual maker fixes it (rule 14), then test-writer runs the test again → steps 4–6 as above.

Layout, components, theme and routes-structure tasks follow steps 1–6 like pages. Infra task (changes no UI: build, deploy, test server, config, dependencies — rule 14): the main session makes the change → **test-writer** adds a test for each listed testability change → findings → main session fixes → back to test-writer → steps 4–6 as above.

One task = one branch = one PR. Never commit to `main` directly.

## Rules

1. Every page lives in `src/pages/<group>/<page>/index.tsx` and is registered only in `src/routes.tsx`.
2. A page's `h1` text equals its menu title in `src/routes.tsx`.
3. No `data-testid` unless the task explicitly asks for it. Use roles, labels and visible text.
4. Every intentional difficulty for testers is marked `// PLAYGROUND-CHALLENGE: <what it trains>` and listed in the PR. A library quirk may be marked only when fixing it is unsafe or impossible; its comment says why it wasn't fixed. A library default the page keeps on purpose is page design, not a quirk: its comment says "page design" and why, and needs no fix reason.
   _Why: 2026-12-18 — Datepicker: Mantine's Escape-only-inside-dropdown quirk had no rule for staying as a challenge; 2026-12-19 — its outside-month days, commented "kept by choice", were blocked as an unfixed quirk though they are page design._
5. No backend and no calls to external services. State lives in React state or `localStorage`.
6. Everything in the repository is in English: UI text, comments, docs, commit messages.
7. Tests never import from `src/`. _(enforced by `npm run check:tests`)_
8. No fixed waits in tests (`waitForTimeout`, `setTimeout`; enforced by `npm run check:tests`). Use web-first assertions. An assertion that an overlay stays open, stays closed, or that an action did nothing, where the page runs a delay, timeout or transition, first advances a paused `page.clock` past that timing, so an element already closing or about to open can't pass. No hidden delay or timeout plus its transition that a test depends on exceeds 1000 ms in total. Exception: a "did nothing" check, never an overlay one, may skip the clock if its action, or the wrong effect it rules out, needs a library's own timer that `runFor` can't be timed to fire, a comment names that timer, and the test proves it the way the procedure describes. Procedure: `.claude/agents/test-writer.md`, "Timed checks (rule 8)".
   _Why: 2026-12-19 — Datepicker: scrollTop checks after close passed without the change; 2026-12-21 — phase 2 plan review: "stays open" / "click does nothing" checks on Dialog, Popover and Toastr would pass during the exit transition; 2026-12-22 — phase 3 plan review: jsPDF's save clicks its download link in a timer queued at a moment a test can't see, so the rule would have blocked correct File Download tests._
9. A task is not done until `npm run verify` passes locally.
10. A page task changes only its own page folder and its own test file. Changes to layout, routes structure, theme or dependencies are a separate task.
11. Use Mantine first. Add a new dependency only if the design document lists it or the task says so.
12. Sample data is invented: no real names, emails, phone numbers or companies.
13. Every change to existing app code made for testability (label, accessible name, role, test id per rule 3, status code) needs an e2e test that relies on it, and every assertion meant to rely on it fails on a build without the change. The reviewer checks this assertion by assertion on such a build. List change → test → assertions in the PR.
    _Why: 2026-12-16 — Form Layouts: three testability fixes shipped with no test covering them; 2026-12-19 — Datepicker: the `overflow: visible` test, and later its scrollTop checks after close, passed without the change._
14. Page, layout, components, theme and routes-structure tasks go to page-builder. Tasks that change no UI (build, deploy, test server, config, dependencies) have no page-builder step: the main session makes the change, test-writer covers each listed testability change (rule 13), reviewer reviews as usual.
    _Why: 2026-12-18 — Deep-link status fix: the workflow only described page tasks, so it was unclear who makes infra changes._
15. When a rule adds a duty to an agent role or to the PR report, update every affected file in the same task: that role's file in `.claude/agents/`, design doc section 8 (Agents), `.github/pull_request_template.md`.
    _Why: 2026-12-18 — rule 13 gave test-writer a new duty, but its agent file and the design doc still said it only tests finished pages._
16. Every enabled interactive control, including one inside a hover card, is reachable by keyboard. An unreachable one is a bug: neither a PLAYGROUND-CHALLENGE nor a "page design" note (rule 4) excuses it. Natively disabled controls are exempt.
    _Why: 2026-12-21 — Popover: "Delivery terms" inside the portalled hover card could not be reached by keyboard._
17. Among buttons visible at the same time in one overlay, no accessible name contains another (case-insensitive, because `getByRole` matches substrings), unless marked as a PLAYGROUND-CHALLENGE. A button that changes its name after a click is fine.
    _Why: 2026-12-21 — Dialog: the × "Close dialog" was planned as not colliding with the footer "Close", but a non-exact "Close" matches both; it reached review unmarked._
18. A fix for a bug already on `main` starts with an e2e test that fails because of that bug, for the expected reason, on the build without the fix. The one who makes the fix never changes that test. If no test can show the bug, the PR says why. List bug → test → failure message in the PR.
    _Why: 2026-12-29 — comparison with the AI-native SDLC course: rule 13 asked for a test that fails without the change only for testability changes, not for bug fixes._

<!-- New rules go above this line. Format:
N. <rule>
   _Why: YYYY-MM-DD — <what went wrong>_
-->
