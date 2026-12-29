// Checks that the agent guards in .claude/hooks block what they must and allow what agents need.
// Run: npm run check:hooks. When a guard lets something through, add the case here first.
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const bash = (command) => ['Bash', { command }]
const read = (path) => ['Read', { file_path: `${root}/${path}` }]
const edit = (path) => ['Edit', { file_path: `${root}/${path}` }]

const cases = {
  'guard-blind.mjs': {
    block: [
      read('src/routes.tsx'),
      ['Read', { file_path: 'src/routes.tsx' }],
      ['Grep', { pattern: 'Dialog', path: 'src' }],
      ['Grep', { pattern: 'Dialog', path: `${root}/src/pages` }],
      ['Grep', { pattern: 'Dialog' }],
      ['Grep', { pattern: 'Dialog', path: root }],
      ['Glob', { pattern: 'src/**/*.tsx' }],
      ['Glob', { pattern: '**/*.tsx' }],
      ['Glob', { pattern: '*.tsx', path: 'src' }],
      ['Glob', { pattern: '{src,tests}/*.ts' }],
      bash('cat src/routes.tsx'),
      bash(`cat ${root}/src/routes.tsx`),
      bash('cat ./src/routes.tsx'),
      bash('cd src && cat routes.tsx'),
      bash('grep -rn Dialog src'),
      bash('grep -rn Dialog .'),
      bash('grep -n -r Dialog'),
      bash('rg Dialog'),
      bash('git show HEAD:src/routes.tsx'),
      bash('git show HEAD'),
      bash('git diff main'),
      bash('git log -p'),
    ],
    allow: [
      read('tests/e2e/shell.spec.ts'),
      read('CLAUDE.md'),
      ['Read', { file_path: 'node_modules/some-package/src/index.js' }],
      ['Grep', { pattern: 'src/', path: 'tests' }],
      ['Glob', { pattern: 'tests/**/*.ts' }],
      ['Glob', { pattern: '*.json' }],
      ['Write', { file_path: 'tests/e2e/new.spec.ts' }],
      bash('echo "${E2E_PORT:-4173}"'),
      bash('npm run build && npm run serve:pages -- --port 4173'),
      bash('npm run test:e2e -- tests/e2e/shell.spec.ts'),
      bash('npm run test:e2e 2>&1 | grep -E "passed|failed"'),
      bash('lsof -nP -iTCP:4173 -sTCP:LISTEN'),
      bash('grep -rn getByRole tests/e2e'),
      bash("curl -s http://localhost:4173/ | grep 'src=\"'"),
      bash('git diff main --stat'),
      bash('git diff main -- tests/'),
      bash('git status && git log --oneline'),
    ],
  },
  'guard-tests.mjs': {
    block: [
      edit('tests/e2e/shell.spec.ts'),
      ['Write', { file_path: 'tests/e2e/new.spec.ts' }],
      edit('playwright.config.ts'),
      edit('scripts/check-tests.mjs'),
      bash("sed -i '' 's/a/b/' tests/e2e/shell.spec.ts"),
      bash(`rm ${root}/tests/e2e/shell.spec.ts`),
      bash('rm -rf tests'),
      bash('echo "" > tests/e2e/shell.spec.ts'),
      bash('cat a.ts >> playwright.config.ts'),
      bash('git checkout main -- tests/e2e/shell.spec.ts'),
    ],
    allow: [
      edit('src/routes.tsx'),
      read('tests/e2e/shell.spec.ts'),
      bash('npm run lint && npm run typecheck && npm run build'),
      bash('npm run test:e2e -- tests/e2e/shell.spec.ts > /tmp/result.txt 2>&1'),
      bash('cat tests/e2e/shell.spec.ts'),
      bash('grep -rn getByRole tests/'),
      bash('rm -rf dist && npm run test:e2e -- tests/e2e/shell.spec.ts'),
      bash('git diff main -- tests/'),
    ],
  },
}

let failed = 0
let total = 0
for (const [hook, expected] of Object.entries(cases)) {
  for (const [verdict, inputs] of Object.entries(expected)) {
    for (const [tool_name, tool_input] of inputs) {
      total++
      const { status, stderr } = spawnSync('node', [resolve(root, '.claude/hooks', hook)], {
        input: JSON.stringify({ tool_name, tool_input, cwd: root }),
        env: { ...process.env, CLAUDE_PROJECT_DIR: root },
        encoding: 'utf8',
      })
      if (status === (verdict === 'block' ? 2 : 0)) continue
      failed++
      console.error(`${hook}: should ${verdict} ${tool_name} ${JSON.stringify(tool_input)}`)
      if (status !== 0 && status !== 2) console.error(stderr)
    }
  }
}

if (failed) {
  console.error(`\n${failed} of ${total} guard case(s) failed.`)
  process.exit(1)
}
console.log(`check:hooks — OK (${total} cases)`)
