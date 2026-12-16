# Phase 0 — Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A deployable empty playground: app shell (header, grouped sidebar, theme, routing, placeholder pages), its e2e tests, the agent setup (rules, roles, hooks) and CI/CD to GitHub Pages.

**Architecture:** Vite SPA served under `/ui-automation-playground/`. A single route table (`src/routes.tsx`) drives both the router and the sidebar, so pages added later appear in the menu automatically. Every page is a folder under `src/pages/<group>/<page>/`.

**Tech Stack:** Vite, React, TypeScript, React Router, Mantine, Playwright, ESLint, Prettier, GitHub Actions.

**Spec:** `docs/specs/2026-12-16-ui-automation-playground-design.md`

## Global Constraints

- Everything in the repository is in English.
- Base path `/ui-automation-playground/`; clean URLs; `404.html` = copy of `index.html`.
- No `data-testid` by default; elements use proper roles and labels.
- Intentional difficulties are marked `// PLAYGROUND-CHALLENGE: ...`.
- No secrets or personal data in the repo.
- Node ≥ 20.

## Review Focus

1. Opening a deep link directly (`/ui-automation-playground/forms/layouts`) must render that page, not a blank screen → test in Task 2.
2. Unknown URL inside the app shows a "Page not found" page with a link home → test in Task 2.
3. Theme choice survives a reload → test in Task 2.
4. Collapsed sidebar still lets a user reach every page (icons with accessible names) → test in Task 2.
5. Assets load under the base path in the production build (tests run against `vite preview`, not the dev server) → Task 1 config.

---

### Task 1: Scaffold and tooling

**Files:** Create `package.json`, `vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, `.prettierrc`, `index.html`, `src/main.tsx`, `playwright.config.ts`, `.gitignore`.

- [ ] Vite React-TS app; `base: '/ui-automation-playground/'`; `MantineProvider` in `main.tsx`.
- [ ] Scripts: `dev`, `build` (tsc -b && vite build && copy index.html → 404.html), `preview`, `lint`, `typecheck`, `format`, `test:e2e`.
- [ ] `playwright.config.ts`: `webServer` = `npm run build && npm run preview -- --port 4173`, `baseURL` = `http://localhost:4173/ui-automation-playground/`, chromium project.
- [ ] Verify: `npm run lint && npm run typecheck && npm run build` exit 0.

### Task 2: App shell, routing, placeholder pages

**Files:** `src/routes.tsx`, `src/App.tsx`, `src/layout/{AppLayout,Header,Sidebar,ThemeToggle}.tsx`, `src/pages/**/index.tsx`, `src/pages/NotFound.tsx`, `tests/e2e/shell.spec.ts`.

**Interfaces — Produces:**

- `type PageRoute = { path: string; title: string; element: ReactNode }`
- `type RouteGroup = { title: string | null; icon: ComponentType; pages: PageRoute[] }`
- `export const routeGroups: RouteGroup[]` — single source for router + sidebar.

- [ ] Write `shell.spec.ts`:
  - `every menu item opens its page` — for each group/page in menu: click link → `h1` has page title, URL ends with path.
  - `deep link renders page` — `goto('forms/layouts')` → `h1` "Form Layouts".
  - `unknown route shows not found` — `goto('nope')` → heading "Page not found", link "Back to Dashboard" works.
  - `theme toggle persists` — click "Toggle color scheme" → `html[data-mantine-color-scheme=dark]`; reload → still dark.
  - `sidebar collapses` — click "Toggle sidebar" → menu labels hidden, links still reachable by accessible name.
- [ ] Run → FAIL.
- [ ] Implement shell with pages: Dashboard (`/`), Forms: Form Layouts, Datepicker; Overlays: Dialog, Window, Popover, Toastr, Tooltip; Extra: Calendar, Drag & Drop, File Download; Charts: Charts; Tables: Smart Table, Tree Grid; Auth: Login, Register, Request Password, Reset Password. Each placeholder: `h1` title + "Coming soon" text.
- [ ] Run → PASS; lint/typecheck green. Commit.

### Task 3: Agent setup

**Files:** `CLAUDE.md`, `.claude/agents/{page-builder,test-writer,reviewer,rules-keeper}.md`, `.claude/settings.json`, `.github/pull_request_template.md`.

- [ ] `CLAUDE.md`: project summary, commands, structure, workflow (builder → test-writer → reviewer → PR), numbered starter rules (~10), "How rules are added" section.
- [ ] Agents per spec §8 (tools and constraints as listed; test-writer must not read `src/`).
- [ ] Hook: `PostToolUse` on `Edit|Write|MultiEdit` → `npm run lint --silent && npm run typecheck --silent`, non-zero exit reported back to the agent.
- [ ] Verify: JSON valid; agent files have `name`, `description`, `tools` frontmatter.

### Task 4: CI/CD and README

**Files:** `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, `README.md`.

- [ ] `ci.yml` on `pull_request` + `push` to `main`: install → lint → typecheck → build → Playwright (chromium) → upload report on failure.
- [ ] `deploy.yml` on `push` to `main`: build → `actions/upload-pages-artifact` (`dist`) → `actions/deploy-pages`.
- [ ] README: what this is, live link, page list, run locally, how the agent team works, contributing.
- [ ] Verify: workflows parse as YAML; full local run `npm run lint && npm run typecheck && npm run test:e2e` green.

### Task 5: Hand-over

- [ ] Copy repo (without `node_modules`, `dist`, reports) into the owner's folder.
- [ ] Owner runs `npm install`, `npm run test:e2e`, `git init` / first commit / push, enables Pages and branch protection.
