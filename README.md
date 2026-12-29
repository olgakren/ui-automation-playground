# UI Automation Playground

A free, public website for practicing UI test automation — forms, date pickers, dialogs, toasts, tooltips, drag & drop, tables, charts, auth flows and more. Point Playwright, Cypress or Selenium at it and practice.

**Live site:** https://olgakren.github.io/ui-automation-playground/

## Practise

Pick a page, read its task in [`docs/exercises.md`](docs/exercises.md) and write the test in your own project against the live site. If you are stuck, open the hint, and then compare your test with the solution.

## Pages

| Group    | Pages                                             |
| -------- | ------------------------------------------------- |
| —        | Dashboard                                         |
| Forms    | Form Layouts, Datepicker                          |
| Overlays | Dialog, Window, Popover, Toastr, Tooltip          |
| Extra    | Calendar, Drag & Drop, File Download              |
| Charts   | Charts                                            |
| Tables   | Smart Table, Tree Grid                            |
| Auth     | Login, Register, Request Password, Reset Password |

Intentional difficulties (delays, dynamic content, tricky DOM) are marked in the source with `PLAYGROUND-CHALLENGE` comments. What is known and accepted as it is, is listed in [`docs/known-gaps.md`](docs/known-gaps.md).

## Run locally

Requires Node.js 20 or newer.

```bash
npm install
npx playwright install chromium
npm run dev        # http://localhost:5173/ui-automation-playground/
npm run test:e2e   # the site's own e2e tests
npm run verify     # all of CI's checks, the e2e tests included
```

## How this site is built

The site is built by a small team of AI agents (Claude Code), each with its own role, coordinated by a human team lead:

| Agent          | Role                                                                                                                                        |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `page-builder` | Builds a page                                                                                                                               |
| `test-writer`  | Writes e2e tests **blind** — through the browser only, without reading the source. If a page can't be tested from the outside, that's a bug |
| `reviewer`     | Read-only review before merge                                                                                                               |
| `rules-keeper` | Turns every mistake into a rule in [`CLAUDE.md`](CLAUDE.md)                                                                                 |

Every edit is linted and typechecked automatically, and a pull request can't be merged until CI is green. See [`CLAUDE.md`](CLAUDE.md) and [`docs/specs`](docs/specs) for details.

## Tech

React, TypeScript, Vite, Mantine, React Router, Playwright. Hosted on GitHub Pages.

## License

The code is under the [MIT License](LICENSE).

The set of pages is inspired by [ngx-admin](https://github.com/akveo/ngx-admin) (MIT); the code, texts and design are our own. The site icon comes from the [Vite](https://github.com/vitejs/vite) starter template (MIT, Copyright (c) 2019-present, VoidZero Inc. and Vite contributors).
