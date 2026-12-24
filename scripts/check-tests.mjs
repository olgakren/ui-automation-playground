// Rules for e2e tests that a linter can't express. Run: npm run check:tests
// Each rule mirrors a numbered rule in CLAUDE.md.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const rules = [
  {
    id: 'Rule 7',
    pattern: /from\s+['"][^'"]*\/src\//,
    message: 'tests must not import from src/ — they test the page as a user sees it',
  },
  {
    id: 'Rule 8',
    pattern: /waitForTimeout\s*\(/,
    message: 'no fixed waits — use web-first assertions (expect(...).toBeVisible() etc.)',
  },
  {
    // Skips comment-only lines and Playwright's time limit: test., testInfo. and test.info().setTimeout.
    id: 'Rule 8',
    pattern:
      /^(?!\s*(?:\/\/|\/?\*)).*(?:(?<!\b(?:test|testInfo|test\.info\(\))\.)\bsetTimeout\s*\(|['"](?:node:)?timers\/promises['"])/,
    message: 'no hand-made waits — use web-first assertions, or page.clock.runFor for timed checks',
  },
]

const files = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path) : path.endsWith('.ts') ? [path] : []
  })

let failed = 0
for (const file of files('tests')) {
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      for (const rule of rules) {
        if (rule.pattern.test(line)) {
          console.error(`${file}:${i + 1}  ${rule.id}: ${rule.message}`)
          failed++
        }
      }
    })
}

if (failed) {
  console.error(`\n${failed} problem(s) found.`)
  process.exit(1)
}
console.log('check:tests — OK')
