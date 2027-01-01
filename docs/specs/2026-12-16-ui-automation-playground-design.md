# UI Automation Playground — Design

Date: 2026-12-16 · Repository: github.com/olgakren/ui-automation-playground · Site: olgakren.github.io/ui-automation-playground

## 1. Why

Two goals, equally important:

1. **The site** — a public playground for practicing UI test automation (Playwright and others). The concept: a set of pages, each one exercising a particular kind of UI element and check. Design, texts and naming are our own.
2. **Learning multi-agent development** — the site is built by a team of AI agents with defined roles, rules that grow from mistakes, and automated checks. The project owner acts as team lead: assigns tasks, reads reports, merges.

## 2. Goals / non-goals / anti-goals

**Goals**

- Cover every type of check listed in section 5.
- The site is deployed online automatically after every merge to `main`.
- Every page has its own Playwright tests in this repository (the site tests itself).
- An agent workflow that can run several tasks in parallel. _Tried in phase 2, then dropped for one task at a time: see section 15._

**Non-goals**

- A backend, a database, or real authentication. All state lives in the browser (`localStorage`).
- A dedicated mobile version (responsiveness only as far as the component library provides it).
- Copying the design, texts or components of Nebular / ngx-admin.

**Anti-goals (a failure even if it "works")**

- A site where everything is trivially clickable by `data-testid` — then there is nothing to practice.
- Accidental flakiness. Difficulties (delays, animations, dynamic ids) are only ever intentional and documented.
- A broken `main`: code with failing tests must never reach the live site.

## 3. Constraints

- Hosting: **GitHub Pages** (static only). Base path `/ui-automation-playground/`.
- Clean URLs (`/forms/layouts`) so tests can use `page.goto(...)`, and a deep link answers with **HTTP 200**, so `expect(response.ok())` works. GitHub Pages has no SPA fallback, so the build (a small plugin in `vite.config.ts`) reads the route list from `src/routes.tsx` and writes a copy of `index.html` for every route as `<path>.html` (e.g. `dist/tables/smart-table.html`); Pages serves `/tables/smart-table` from that file with 200 and no redirect. `index.html` is also copied to `404.html`: an unknown URL still renders the app's not-found page, with a real **HTTP 404**.
- E2E tests run against `dist/` through `scripts/serve-pages.mjs`, a tiny Node server that resolves URLs the way Pages does (file → `<path>.html` → `<path>/index.html` → `404.html` with 404). `vite preview` is not used for tests: it answers 200 for every URL and would hide a missing route page.
- Known limitation: a route URL with a trailing slash (`/tables/smart-table/`) still renders through `404.html` with HTTP 404. The app never links that way. Writing `<path>/index.html` as well would make Pages answer the canonical URL with a 301, so it is left as is. Dynamic routes (`:id`) are not supported by this scheme; the build fails if one appears.
- The repository is public → no secrets, keys or personal data.
- Everything in the repository — site UI, documentation, agent instructions, code comments — is in **English**.

## 4. Approaches (A chosen)

|          | Approach                                  | Pros                                                                               | Cons                                                              |
| -------- | ----------------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| **A ✅** | React + TypeScript + ready-made libraries | TypeScript already familiar from Playwright; realistic, complex DOM; fast to build | Looks different from ngx-admin                                    |
| B        | Angular + Nebular, as in ngx-admin        | Closest to ngx-admin                                                               | Effectively a copy of ngx-admin; Angular is heavier to start with |
| C        | Everything from scratch, no libraries     | Full control over the DOM                                                          | Datepicker, tables, charts from scratch — weeks of work           |

**A** chosen by the project owner on 2026-12-16.

## 5. Pages

Left sidebar menu with groups + header (site name, short description, link to the exercises on GitHub, light/dark theme switch, sidebar collapse button).

| Group    | Page                                                     | What it exercises                                                                                                                                     |
| -------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| —        | **Dashboard**                                            | ON/OFF toggles (device cards), temperature slider, tabs, contact list, event log with search and pause                                                |
| Forms    | **Form Layouts**                                         | 6 differently structured forms: inline, grid with radios (one option disabled), no labels (placeholders only), basic with checkbox, block, horizontal |
| Forms    | **Datepicker**                                           | single date, date range, date with min/max                                                                                                            |
| Overlays | **Dialog**                                               | modal with a component, with a template, returning a value, closable / not closable by Esc and backdrop click                                         |
| Overlays | **Window**                                               | window that minimizes/expands, form inside a window                                                                                                   |
| Overlays | **Popover**                                              | popovers on click/hover, on different sides, with a form inside                                                                                       |
| Overlays | **Toastr**                                               | toast configurator: position, type, duration, dismiss on click, counter                                                                               |
| Overlays | **Tooltip**                                              | tooltips on different sides, with icon, with delay                                                                                                    |
| Extra    | **Calendar**                                             | month calendar, single date and range selection, month/year navigation                                                                                |
| Extra    | **Drag & Drop**                                          | two columns (To do / Done), dragging between them, adding and deleting tasks                                                                          |
| Extra    | **File Download**                                        | download of a PDF generated in the browser                                                                                                            |
| Charts   | **Charts**                                               | several ECharts charts (line, bar, pie) with a legend that toggles series                                                                             |
| Tables   | **Smart Table**                                          | per-column filters, sorting, add/edit/delete row (with confirmation), pagination                                                                      |
| Tables   | **Tree Grid**                                            | expanding/collapsing nested rows, search, sorting                                                                                                     |
| Auth     | **Login / Register / Request Password / Reset Password** | field validation, error messages, checkboxes, simulated successful sign-in                                                                            |

Selector policy: by default **no `data-testid`**; elements get proper roles and labels (locators `getByRole`, `getByLabel`). Each intentional difficulty is marked in the code with a `// PLAYGROUND-CHALLENGE: ...` comment.

## 6. Technology

- Vite + React + TypeScript, React Router
- Mantine (forms, datepicker, calendar, modals, popovers, tooltips, notifications)
- TanStack Table (Smart Table, Tree Grid)
- ECharts (`echarts-for-react`)
- dnd-kit (Drag & Drop)
- jsPDF (PDF generation)
- oxlint + Prettier, `tsc` for type checking
- Playwright for e2e tests

## 7. Repository structure

```
ui-automation-playground/
├── CLAUDE.md                  # project rules for all agents
├── .claude/
│   ├── agents/                # agent roles (section 8)
│   ├── hooks/                 # check after every edit, two agent guards (section 9)
│   └── settings.json          # turns on the check after every edit; the agent files turn on the guards
├── .github/
│   ├── workflows/ci.yml       # checks on every PR
│   ├── workflows/deploy.yml   # deploy to GitHub Pages from main
│   └── pull_request_template.md   # agent report format
├── docs/
│   ├── specs/                 # design documents
│   ├── plans/                 # implementation plans of phases 0 and 2–6
│   ├── known-gaps.md          # what the owner accepted as it is
│   └── exercises.md           # exercises for people who practise on the site
├── public/                    # files copied to the site as they are (the icon)
├── scripts/                   # serve-pages.mjs, check-tests.mjs, check-hooks.mjs
├── src/
│   ├── routes.tsx             # the single list of pages
│   ├── theme.ts               # Mantine theme
│   ├── layout/                # header, menu, theme switch
│   └── pages/<group>/<page>/  # one folder per page
├── tests/e2e/                 # <page>.spec.ts for each page, shell.spec.ts for the layout
├── playwright.config.ts
├── vite.config.ts             # build, with one .html file per route (section 3)
├── LICENSE                    # MIT
└── README.md
```

## 8. Agents

| Agent          | Role                                                                                                                                                    | Tools                                  | Constraints                                                                                                                                                                                                                                                           |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `page-builder` | Builds or changes a page, or the shared layout, components, theme or routes structure, for a given task                                                 | all                                    | Does not write e2e tests for its own work; a hook blocks changes to `tests/` and the test checks                                                                                                                                                                      |
| `test-writer`  | Writes e2e tests for a finished page, or before a bug fix (rule 18); adds a test for every listed testability change (rule 13), including infra changes | read/write in `tests/`, run Playwright | **Blind:** does not read `src/`; sees the page only through the browser. If a test can't be written without peeking at the source, the page is badly built — that's a bug for whoever made the change (`page-builder`, or the main session on an infra task)          |
| `reviewer`     | Reviews the PR before merge                                                                                                                             | read-only + run commands               | Edits nothing on the branch; may build a throwaway copy to check rule 13 (without a testability change), rule 18 (without the bug fix) or rule 8's real-timers exception (with the tested action made to have an effect); writes a report: problem → where → severity |
| `rules-keeper` | After a mistake, turns it into a new rule in `CLAUDE.md`; names the agent file or PR template a new duty must go into                                   | read; edit `CLAUDE.md` only            | A rule must be short and checkable; if it can be checked automatically, proposes a lint rule or test instead of text                                                                                                                                                  |

The main Claude Code session is the orchestrator: it takes a task from the project owner, calls the agents in order and finally opens a PR with a report (`.github/pull_request_template.md`).

- **Page task** (also layout, components, theme and routes-structure tasks): page-builder → test-writer → (testability findings → page-builder → test-writer with every testability change listed, findings or not) → reviewer → PR.
- **Infra task** (a task that changes no UI: build, deploy, test server, config, dependencies): the main session makes the change itself → test-writer adds a test for each listed testability change → (testability findings → main session fixes → test-writer) → reviewer → PR.
- **Bug fix** (rule 18): test-writer writes a test that fails because of the bug → page-builder (or the main session on an infra task) fixes it without changing the test → test-writer runs it again → reviewer checks that it fails without the fix → PR. For a guard bug, the main session adds a failing `check:hooks` case first, then fixes the guard.
- **Before every review** the main session runs `npm run verify` (rule 9).
- test-writer and the reviewer read `docs/known-gaps.md` first and don't report what it lists as a finding, unless the task's own changes make a gap worse.
- On every task, test-writer reports each existing assertion it removed or loosened and why; the PR lists them, and the reviewer blocks one without a reason that follows from the task (rule 19).
- A library quirk may stay as a PLAYGROUND-CHALLENGE only when fixing it is unsafe or impossible (rule 4): page-builder says why in the challenge comment, the reviewer checks the reason, and the PR lists it. A library default kept on purpose is page design, not a quirk: its comment says so and why.
- A task that adds, changes or removes a PLAYGROUND-CHALLENGE updates `docs/exercises.md` in the same PR (rule 4). The main session does it, not page-builder; the PR lists the exercises changed, and the reviewer checks them.
- Timed stays-open / stays-closed / did-nothing assertions follow the clock procedure in `.claude/agents/test-writer.md` (rule 8); page-builder shows on the page any delay or timeout that with its transition exceeds 1000 ms, and the reviewer checks both. The only exception, for a "did nothing" check that depends on a library's own timer that `runFor` can't be timed to fire, is in the same procedure; the reviewer checks its conditions and that each such check fails on a throwaway build where the action does have an effect.
- Every enabled interactive control is reachable by keyboard, and no challenge mark or "page design" note excuses one that isn't (rule 16); button names visible together in one overlay don't contain one another unless marked as a PLAYGROUND-CHALLENGE (rule 17): page-builder builds it so, the reviewer checks it.
- Each role that serves the site uses its own port, derived from the session port (`E2E_PORT`, default 4173): test-writer the port itself, the reviewer's throwaway copy + 100, page-builder's own checks + 200. Details are in the agent files.
- Every testability change has an e2e test, and every assertion meant to rely on it fails without it; the reviewer checks this on a build without the change, assertion by assertion. The PR lists change → test → assertions (rule 13). A new duty for an agent or the PR, from a rule or from a reviewer check, is written into the file of the one who must fulfil it, this section and the PR template in the same task (rule 15).

## 9. Rules and checks

**`CLAUDE.md`** — a numbered list of rules. Every new rule: short text + where it came from (date and what went wrong). We start with ~10 basic rules.

**Hooks (Claude Code):** after every edit of a TypeScript file — `oxlint` on that file and `tsc` on the project, so the agent immediately sees what it broke. Two guards run before a tool call: `guard-blind.mjs` keeps test-writer out of `src/`, `guard-tests.mjs` keeps page-builder from changing tests. They catch slips and are not a sandbox; `npm run check:hooks` tests both.

**`npm run check:tests`:** rules for tests that a linter can't check, and `docs/exercises.md`: every page has a section and every section a page, and every linked spec file and test exists.

**CI (GitHub Actions, on every PR):** lint → format → typecheck → `check:tests` → `check:hooks` → Playwright tests on the production build. `npm run verify` runs the same checks locally, on its own server, and fails if the port is taken. If anything is red, the PR can't be merged (enforced by a branch protection rule on `main`).

**Deploy (on every push to `main`):** build → publish to GitHub Pages.

## 10. Parallel work

**The project runs one task at a time.** Parallel sessions were tried in phase 2, Wave 1, and dropped, because approving several sessions at once was unmanageable (section 15). The setup used there is kept below as a record; the test port (`E2E_PORT`) still works this way.

Each parallel task is a separate branch in a separate `git worktree` (a separate folder) with its own Claude Code session, so sessions don't interfere. Each parallel session is launched with its own e2e test port, e.g. `E2E_PORT=4174 claude` (4173, 4174, 4175); its agents inherit it, so its tests never run against another worktree's server. Each worktree runs `npm ci` first (`node_modules` is per folder). Each session ends with a PR whose description follows the report template: what was done, which tests, what didn't work, which new rules are proposed. The project owner reads the reports and merges.

## 11. Phases

| Phase | What                                                                                                                                | Who                                                         |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| 0     | Skeleton: Vite/React, header, menu, theme, routing, empty pages; agents, `CLAUDE.md`, hooks, CI, deploy; first deploy online — done | Claude in chat (foundation)                                 |
| 1     | Forms (Form Layouts, Datepicker) — done                                                                                             | Owner + agents (first practice, one task at a time)         |
| 2     | Overlays (5 pages) — done                                                                                                           | Wave 1 in parallel, then one session at a time (section 10) |
| 3     | Extra (Calendar, Drag & Drop, File Download) — done                                                                                 | one session at a time (section 10)                          |
| 4     | Tables — done                                                                                                                       |                                                             |
| 5     | Charts + Dashboard — done                                                                                                           |                                                             |
| 6     | Auth — done                                                                                                                         |                                                             |

The order of phases 1–6 can change.

## 12. Owner's checklist (outside the code)

- [x] Local folder connected to the chat
- [x] Empty public repository on GitHub
- [x] Check `node --version` (≥ 20) and `claude --version` in Terminal (24.22.0 and 2.1.358 on 2026-12-29)
- [x] First `git push` from the owner's Terminal
- [x] After the first push: **Settings → Pages → Source: GitHub Actions**
- [x] After the first push: **Settings → Branches → Add rule** for `main`: require a pull request + require status checks (settings checked by the owner on 2026-12-27)
- [x] ~~Allow file deletion in the folder (a request will appear in the chat)~~ — no longer needed: it belonged to the first setup in the chat

## 13. Left to the builder

Exact colors, fonts, placeholder texts, data for tables and charts, the specific intentional difficulties on each page (within section 5 and the anti-goals), library versions.

## 14. Definition of done

Confirmed by the owner on 2026-12-29. The project is done when:

- [x] All 18 pages are online and covered by e2e tests (on 2026-12-29 each live page answered 200, and each has its own spec).
- [x] A PR with a red CI can't be merged into `main` (branch protection, for administrators too).
- [x] Focus stays clear of the header (#55), and the PR that adds this section is merged. This text reaches `main` only with that merge, so on `main` the item is true.
- [x] Known gaps are written down in [`docs/known-gaps.md`](../known-gaps.md).
- [x] Other ideas are in the backlog (section 16) and don't block completion.

## 15. Decisions after phase 6

**Code splitting per page: rejected.** Tried in a prototype on 2026-12-29.

- JS and CSS for one page drop from about 310 to 210–240 KB (gzip).
- On a fast mobile connection the page appeared later in that prototype, 0.66 s instead of 0.46 s, because React holds back a suspended page for about 0.3 s. On a slow one it took 1.6–1.9 s instead of 1.9 s.
- Even without that delay, a page file that fails to load after a deploy would need its own error handling.
- ECharts and jsPDF already load on demand.

So the build's warning about chunks larger than 500 kB is expected.

**Parallel agent work: dropped.** This goal from section 2 was tried in phase 2, then replaced by one task at a time, because approving several sessions at once was unmanageable. This is a conclusion, not unfinished work.

**Datepicker follows the real date (2027-01-01).** Its calendars opened on March 2026, which had become the past and looked unnatural. Now they open on the current month, and the limits are counted from today, as on live sites. No page keeps a fixed month. Tests freeze the date with `page.clock`.

## 16. Backlog

Optional ideas. None of them blocks completion (section 14).

- A separate `document.title` for every page. Now all pages have the same one.
- A check in `scripts/check-tests.mjs` that `runFor` is never used without `clock.install` before `goto` (rule 8).
- An automatic check for `data-testid` (rule 3).
