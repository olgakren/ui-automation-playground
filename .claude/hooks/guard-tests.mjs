// PreToolUse hook for the page-builder agent: it must not change the tests or what checks them,
// so a failing test is answered by fixing the page, never by weakening the test.
// This guards against slips, it is not a sandbox. When a case can't be decided simply, it is allowed.
// Known limits, not caught:
// - paths in variables, loops and scripts: for f in tests/e2e/*; do sed -i … $f; done
// - a whole-project search piped to xargs: grep -rl text . | xargs sed -i …
// - git revert, git apply and git reset <commit> -- tests
// - a fixer run on the whole project: npm run format, npx oxlint --fix
// - a filter before xargs: find tests -name "*.ts" | sort | xargs rm
// - find . -name "*.spec.ts" -delete, git clean -fd tests, git checkout -f, patch -p1 < x.patch,
//   rm {tests,docs}/x
// Wrongly blocked: git stash push src/routes.tsx; with `--` before the path it is allowed.
import { existsSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { findStarts, gitCommand, insideXargs, parse, readSearch } from './shell-command.mjs'

const {
  tool_name = '',
  tool_input = {},
  cwd,
} = JSON.parse(await new Response(process.stdin).text())
const root = resolve(process.env.CLAUDE_PROJECT_DIR || cwd || process.cwd())
const base = resolve(cwd || root)

const block = () => {
  process.stderr.write(
    'Blocked: page-builder must not change tests/, playwright.config.ts or scripts/check-tests.mjs. ' +
      'Fix the page instead. If the test itself is wrong, say so in your report: test-writer changes it.',
  )
  process.exit(2)
}

// The project a path is in: this one or another worktree. A tests/ folder elsewhere is not ours.
const projectOf = (full) => {
  if (!relative(root, full).startsWith('..')) return root
  let folder = full
  while (folder !== dirname(folder) && !existsSync(join(folder, '.git'))) folder = dirname(folder)
  return folder === dirname(folder) ? null : folder
}
const isProtected = (path, from = base) => {
  const full = resolve(from, path)
  const project = projectOf(full)
  if (!project) return false
  const inside = relative(project, full).replaceAll('\\', '/')
  return /^(tests(\/|$)|playwright\.config\.ts$|scripts\/check-tests\.mjs$)/.test(inside)
}
// For git, a path that is the project folder, or above it, has the tests in it too.
const holdsTests = (path, from) =>
  isProtected(path, from) || !relative(resolve(from, path), root).startsWith('..')

const changesFiles = (name, args) => {
  const has = (pattern) => args.some((arg) => pattern.test(arg))
  return (
    /^(rm|rmdir|unlink|mv|tee|truncate|touch|patch)$/.test(name) ||
    (name === 'sed' && has(/^(-[a-zA-Z]*i|--in-place)/)) ||
    (name === 'perl' && has(/^-\w*i/)) ||
    (name === 'prettier' && has(/^(--write|-w)$/)) ||
    (name === 'oxlint' && has(/^--fix/))
  )
}

const checkGit = (command) => {
  const { sub, args, here } = gitCommand(command)
  const has = (pattern) => args.some((arg) => pattern.test(arg))
  const afterDashes = args.includes('--') ? args.slice(args.indexOf('--') + 1) : null
  const touchesTests = (afterDashes ?? args.filter((arg) => !arg.startsWith('-'))).some((path) =>
    holdsTests(path, here),
  )

  if (sub === 'reset' && has(/^--hard$/)) block()
  // A stash without paths also hides test-writer's uncommitted tests.
  if (sub === 'stash' && !/^(list|show|pop|apply|drop|branch)$/.test(args[0] ?? '')) {
    if (!afterDashes || touchesTests) block()
  }
  // A new branch may have "tests" in its name; `restore --staged` leaves the files as they are.
  if (sub === 'checkout' && has(/^(-b|-B|--orphan)$/)) return
  if (sub === 'restore' && has(/^(--staged|-S)$/) && !has(/^(--worktree|-W)$/)) return
  if (/^(checkout|restore|rm|mv)$/.test(sub) && touchesTests) block()
}

const checkCommand = (command) => {
  const { name, args, here, writes, source } = command
  const touchesTests = (paths) => paths.some((path) => isProtected(path, here))
  if (touchesTests(writes)) block()
  if (name === 'git') return checkGit(command)
  if (changesFiles(name, args) && touchesTests(args)) block()
  // Copying from tests/ is fine, copying into it is not.
  if (/^(cp|ln|rsync)$/.test(name) && touchesTests(args.slice(-1))) block()

  if (name === 'find' && touchesTests(findStarts(command))) {
    const run = args.findIndex((arg) => /^-(exec|execdir|ok)$/.test(arg)) + 1
    if (args.includes('-delete') || (run && changesFiles(args[run], args.slice(run + 1)))) block()
  }
  // `grep -rl … tests | xargs sed -i …`: the files come from the command before xargs.
  const inner = insideXargs(command)
  if (inner && changesFiles(inner.name, inner.args)) {
    const listed = /grep$|^rg$/.test(source?.name) ? readSearch(source.args).paths : source?.args
    if (touchesTests(inner.args) || listed?.some((path) => isProtected(path, source.here))) block()
  }
}

if (tool_name === 'Bash') {
  parse(String(tool_input.command ?? ''), base).forEach(checkCommand)
} else if (/Edit|Write/.test(tool_name)) {
  const path = tool_input.file_path || tool_input.notebook_path
  if (path && isProtected(path)) block()
}
