// Rules for e2e tests that a linter can't express, and the links from docs/exercises.md to pages and
// tests. Run: npm run check:tests
// Each rule mirrors a numbered rule in CLAUDE.md.
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, posix } from 'node:path'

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

// docs/exercises.md

const EXERCISES = 'docs/exercises.md'
const ROUTES = 'src/routes.tsx'
// The headings that are not pages.
const OTHER_SECTIONS = ['Start', 'Suggested order', 'What you practise']

const fail = (where, message) => {
  console.error(`${where}  ${message}`)
  failed++
}

// The names of all tests by spec file. Playwright lists them itself, so a name built from a template
// (`each placement ...: ${side}`) is here once for every value, as the exercises write it.
function listTests() {
  let output
  try {
    output = execFileSync(
      process.execPath,
      ['node_modules/@playwright/test/cli.js', 'test', '--list', '--reporter=json'],
      { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
    )
  } catch (error) {
    // With a broken test file the JSON still comes, with the errors in it.
    let reason = error.stderr || error.message
    try {
      reason = JSON.parse(error.stdout)
        .errors.map(({ message }) => message)
        .join('\n')
    } catch {
      // No JSON: Playwright did not even start.
    }
    console.error(`Playwright could not list the tests:\n${reason}`)
    process.exit(1)
  }
  const { config, suites } = JSON.parse(output)
  const root = posix.relative(process.cwd(), config.rootDir)
  const tests = new Map()
  const collect = ({ file, specs = [], suites: inner = [] }) => {
    const path = posix.join(root, file)
    if (!tests.has(path)) tests.set(path, new Set())
    for (const { title } of specs) tests.get(path).add(title)
    inner.forEach(collect)
  }
  suites.forEach(collect)
  return tests
}

function pageTitles() {
  const source = readFileSync(ROUTES, 'utf8')
  const titles = [...source.matchAll(/\bpath: '[^']*',\s*title: (['"])(.*?)\1/g)].map((m) => m[2])
  // A route written in another way must not go unnoticed.
  const count = [...source.matchAll(/\bpath: ['"`]/g)].length
  if (titles.length === 0 || titles.length !== count) {
    fail(ROUTES, `found ${count} paths but ${titles.length} titles next to them`)
  }
  return titles
}

// The solution links a spec file, then names its tests: [`x.spec.ts`](path): `test name`
function checkSolution(where, exercise, text, tests) {
  const solution = text.split('<summary>Solution</summary>')[1]?.split('</details>')[0] ?? ''
  let spec = null
  let names = 0
  for (const [, link, name] of solution.matchAll(/\[[^\]]*\]\(([^)]*)\)|`([^`]+)`/g)) {
    if (link) {
      spec = posix.join('docs', link)
      if (!existsSync(spec)) fail(where, `${exercise}: the linked file ${spec} does not exist`)
    } else {
      names++
      // For a missing file, its error above is enough.
      if (spec && existsSync(spec) && !tests.get(spec)?.has(name)) {
        fail(where, `${exercise}: ${spec} has no test named "${name}"`)
      }
    }
  }
  if (!spec) fail(where, `${exercise}: the solution links no spec file`)
  if (names === 0) fail(where, `${exercise}: the solution names no test`)
}

function checkExercises() {
  const tests = listTests()
  const pages = pageTitles()
  const sections = []
  const exercises = []
  readFileSync(EXERCISES, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      const where = `${EXERCISES}:${i + 1}`
      if (line.startsWith('## ')) sections.push({ title: line.slice(3).trim(), where, count: 0 })
      else if (line.startsWith('### ') && pages.includes(sections.at(-1)?.title)) {
        sections.at(-1).count++
        exercises.push({ title: line.slice(4).trim(), where, text: '', section: sections.at(-1) })
      } else if (exercises.length > 0 && exercises.at(-1).section === sections.at(-1)) {
        exercises.at(-1).text += `${line}\n`
      }
    })

  for (const page of pages) {
    if (!sections.some(({ title }) => title === page)) {
      fail(EXERCISES, `the page "${page}" of ${ROUTES} has no section "## ${page}"`)
    }
  }
  for (const { title, where, count } of sections) {
    if (OTHER_SECTIONS.includes(title)) continue
    if (!pages.includes(title)) fail(where, `the section "${title}" has no page in ${ROUTES}`)
    else if (count === 0) fail(where, `the section "${title}" has no exercises`)
  }
  for (const { title, where, text } of exercises) checkSolution(where, title, text, tests)
}

checkExercises()

if (failed) {
  console.error(`\n${failed} problem(s) found.`)
  process.exit(1)
}
console.log('check:tests — OK')
