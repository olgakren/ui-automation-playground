// Checks that the agent guards in .claude/hooks block what they must and allow what agents need.
// Run: npm run check:hooks. When a guard lets something through, add the case here first.
import { spawn } from 'node:child_process'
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
      bash('git log -p --stat'),
      bash('git -C . diff main'),
      bash('git diff main -- .'),
      bash('git stash show -p'),
      bash('git ls-files | xargs grep Dialog'),
      bash('echo "$(git diff main)"'),
      bash('egrep -rn Dialog .'),
      bash('grep -rn Dialog tests .'),
      bash('grep -rn Dialog --include "*.tsx"'),
      bash('grep -rn Dialog tests; grep -rn Dialog'),
      bash('(cd tests && ls); grep -rn Dialog .'),
      bash('cat **/*.tsx'),
      bash('ls src'),
      bash('ls -R'),
      bash('find . -name "*.tsx" | xargs cat'),
      bash('find . -name "*.tsx" -exec cat {} +'),
      bash("bash -c 'cat src/routes.tsx'"),
      bash("node -e \"console.log(require('fs').readFileSync('src/routes.tsx', 'utf8'))\""),
      bash('curl -s http://localhost:5173/ui-automation-playground/src/main.tsx'),
      bash('grep -rn Dialog . | grep -v tests/'),
      bash('rg Dialog | grep -v tests/'),
      bash('git diff main | grep -A5 tests/'),
      bash('git log --oneline -p | grep -v docs/'),
      bash('grep -rn "tests/" .'),
      bash('grep -rn Dialog . --exclude-dir dist'),
      bash('git diff main > /tmp/tests/d.txt'),
      bash('fgrep -r Dialog .'),
      bash('time rg Dialog'),
      bash('(rg Dialog)'),
      bash('git -c color.ui=never diff main'),
      bash('git format-patch -1 --stdout'),
      bash('git grep Dialog'),
      bash('git blame src/routes.tsx'),
      bash('ag Dialog'),
      bash('grep --recursive Dialog .'),
      bash('git log -u'),
      bash('git log --patch'),
      bash('cat < src/routes.tsx'),
      bash('head -5 */*.tsx'),
      bash('tree'),
      bash('git show HEAD:src'),
      ['Glob', { pattern: '**/*' }],
      ['Glob', { pattern: '*/*.tsx' }],
      ['Glob', { pattern: '**/*.{ts,tsx}' }],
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
      bash('git show main:tests/e2e/shell.spec.ts'),
      bash('git show HEAD:package.json'),
      bash('git show --stat HEAD'),
      bash('git diff main -- CLAUDE.md'),
      bash("git diff main -- . ':!src'"),
      bash('git diff --name-only main'),
      bash('git log -p -- tests/'),
      bash('cd tests && grep -rn getByRole .'),
      bash('grep -rn getByRole ./tests | head -20'),
      bash('grep -rn "a|b" tests > /tmp/found.txt 2>&1'),
      bash('grep -rn "from .*src/" tests/'),
      bash('grep -n "getAttribute(\'src\')" tests/e2e/shell.spec.ts'),
      bash('grep -rn toBeVisible node_modules/@playwright/test'),
      bash('grep -rn Error /tmp/results'),
      bash('find tests -name "*.ts" | xargs grep -l clock'),
      bash('find . -maxdepth 1'),
      bash("# the page's own check\nls tests"),
      bash(
        "cat > tests/e2e/new.spec.ts <<'EOF'\nawait expect(image).toHaveAttribute('src', /logo/)\nEOF",
      ),
      ['Glob', { pattern: '**/*.spec.ts' }],
      ['Glob', { pattern: '**/tests/**/*.ts' }],
      ['Glob', { pattern: '{tests,docs}/**/*' }],
      ['Glob', { pattern: '**/*.md' }],
      ['Glob', { pattern: '**/playwright.config.ts' }],
      bash('curl -s localhost:4173 | grep -oE \'(src|href)="[^"]*"\''),
      bash('npm run test:e2e -- -g "the img src is set"'),
      bash('git commit -m "Tests: check the image src"'),
      bash('grep -rnE "getByRole|a" tests/e2e | grep -v src'),
      bash('git diff main -- package.json'),
      bash('git diff -- playwright.config.ts'),
      bash('git blame CLAUDE.md'),
      bash('rg -n foo CLAUDE.md'),
      bash('grep -rn foo playwright-report'),
      bash('grep -rn foo test-results'),
      bash('grep -rn "a && b" tests/e2e'),
      bash('grep -rn "a;b" tests/e2e'),
      bash('git diff \\\n  -- tests/'),
      bash('git diff --name-status main'),
      bash('git grep "src/" tests'),
      bash('npm run test:e2e | rg failed'),
      bash("sed -n '/src/p' tests/e2e/shell.spec.ts"),
      bash('grep -rn foo . --include="*.md"'),
      bash('grep -rn foo . --exclude-dir=src'),
      bash('find . -name "*.spec.ts" | xargs grep -l clock'),
      bash('git diff --name-only main | grep tests/ | xargs cat'),
      bash('echo "no src/ access needed"'),
      bash('git log --oneline -- tests'),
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
      bash('git checkout .'),
      bash('git restore .'),
      bash('git checkout main -- .'),
      bash('git -C . checkout main -- tests'),
      bash('cd tests/e2e && rm shell.spec.ts'),
      bash('cd tests && echo "" > e2e/shell.spec.ts'),
      bash('cp /tmp/copy.ts tests/e2e/shell.spec.ts'),
      bash('echo x | tee tests/e2e/shell.spec.ts'),
      bash('find tests -name "*.ts" -delete'),
      bash('grep -rl waitFor tests | xargs sed -i "" s/a/b/'),
      bash('npx prettier --write tests/e2e/shell.spec.ts'),
      bash('E2E_PORT=4174 rm tests/e2e/shell.spec.ts'),
      bash("sed -i '' 's/toBeVisible();/toBeHidden();/' tests/e2e/a.spec.ts"),
      bash("sed -i '' 's|a|b|' tests/e2e/a.spec.ts"),
      bash("perl -i -pe 's/a;/b/' tests/e2e/x.spec.ts"),
      bash('sed --in-place s/a/b/ tests/e2e/x.spec.ts'),
      bash('npx oxlint --fix tests'),
      bash('git stash'),
      bash('git stash push -u'),
      bash('git stash && npm run build'),
      bash('git reset --hard HEAD'),
      bash('git rm tests/e2e/x.spec.ts'),
      bash('git mv tests/e2e/x.spec.ts tests/e2e/y.spec.ts'),
      bash('mv tests/e2e/x.spec.ts /tmp/x.ts'),
      bash('touch tests/e2e/x.spec.ts'),
      bash('truncate -s 0 tests/e2e/x.spec.ts'),
      bash('unlink tests/e2e/x.spec.ts'),
      bash('git restore --staged --worktree tests'),
      bash("find tests -name '*.ts' -exec sed -i '' s/a/b/ {} +"),
      bash('cp /tmp/config.ts playwright.config.ts'),
      bash('echo x &> scripts/check-tests.mjs'),
      ['NotebookEdit', { notebook_path: 'tests/e2e/x.ipynb' }],
      ['MultiEdit', { file_path: 'tests/e2e/x.spec.ts' }],
    ],
    allow: [
      edit('src/routes.tsx'),
      read('tests/e2e/shell.spec.ts'),
      bash('npm run lint && npm run typecheck && npm run build'),
      bash('npm run test:e2e -- tests/e2e/shell.spec.ts > /tmp/result.txt 2>&1'),
      bash('cat tests/e2e/shell.spec.ts'),
      bash('grep -rn getByRole tests/'),
      bash('rm -rf dist && npm run test:e2e -- tests/e2e/shell.spec.ts'),
      bash('git checkout -b page/dialog'),
      bash('git checkout main'),
      bash('git restore src/routes.tsx'),
      bash('git restore --staged .'),
      bash('cp tests/e2e/shell.spec.ts /tmp/copy.ts'),
      bash('rm -rf test-results playwright-report'),
      bash('npm run test:e2e -- tests/e2e/shell.spec.ts | tee /tmp/result.txt'),
      bash('npm run format'),
      bash('npx prettier --write src/routes.tsx'),
      bash('grep -rl waitFor src | xargs sed -i "" s/a/b/'),
      bash('sed -n 1,20p tests/e2e/shell.spec.ts'),
      bash('rm /tmp/old.txt; cat tests/e2e/shell.spec.ts'),
      bash('git diff main -- tests/'),
      bash('git checkout -b tests/foo'),
      bash('git checkout -b fix/tests'),
      bash('rm -rf /tmp/tests'),
      bash('git commit -m "Dialog: fix; rm tests helper"'),
      ['Write', { file_path: '/private/tmp/scratch/tests/x.ts' }],
      bash('git stash list'),
      bash('git stash pop'),
      bash('git stash push -- src/routes.tsx'),
      bash('git reset HEAD'),
      bash('npx oxlint --fix src'),
      bash('grep -rl "tests" src | xargs sed -i "" s/a/b/'),
      bash('find src -name "*.bak" -delete'),
      bash('echo "rm tests/x"'),
      bash('git diff main > /tmp/d.txt'),
      bash(
        'CI=1 E2E_PORT=$(( ${E2E_PORT:-4173} + 200 )) npm run test:e2e -- tests/e2e/dialog.spec.ts',
      ),
    ],
  },
}

const runCase = ({ hook, verdict, tool_name, tool_input }) =>
  new Promise((done) => {
    const guard = spawn('node', [resolve(root, '.claude/hooks', hook)], {
      env: { ...process.env, CLAUDE_PROJECT_DIR: root },
    })
    let stderr = ''
    guard.stderr.on('data', (chunk) => (stderr += chunk))
    guard.on('close', (status) => {
      const passed = status === (verdict === 'block' ? 2 : 0)
      if (!passed) {
        console.error(`${hook}: should ${verdict} ${tool_name} ${JSON.stringify(tool_input)}`)
        if (status !== 0 && status !== 2) console.error(stderr)
      }
      done(passed)
    })
    guard.stdin.end(JSON.stringify({ tool_name, tool_input, cwd: root }))
  })

const queue = Object.entries(cases).flatMap(([hook, expected]) =>
  Object.entries(expected).flatMap(([verdict, inputs]) =>
    inputs.map(([tool_name, tool_input]) => ({ hook, verdict, tool_name, tool_input })),
  ),
)
const total = queue.length
let failed = 0
// Each case starts its own node process, so a few run side by side.
const worker = async () => {
  for (let next = queue.shift(); next; next = queue.shift()) if (!(await runCase(next))) failed++
}
await Promise.all(Array.from({ length: 6 }, worker))

if (failed) {
  console.error(`\n${failed} of ${total} guard case(s) failed.`)
  process.exit(1)
}
console.log(`check:hooks — OK (${total} cases)`)
