// PreToolUse hook for the test-writer agent: it tests pages "blind",
// so attempts to read the application source (src/) are blocked.
// This guards against slips, it is not a sandbox. When a case can't be decided simply, it is allowed.
// Known limits, not caught:
// - paths in variables, loops, scripts and heredocs: for f in $(git ls-files); cat $(git ls-files)
// - a filter before xargs: git ls-files | grep tsx | xargs cat
// - commands that only list names: git ls-files, git diff --name-only, find . -name "*.tsx"
// - git paths with a wildcard: git diff main -- "*.tsx", git grep Dialog -- "*.tsx"
// - a search from the root for a full file name: grep -rn Dialog . --include=index.tsx,
//   find . -name routes.tsx | xargs cat
// - a named folder or file after a wildcard: cat **/pages/**/*.tsx, cat */routes.tsx
// - git log -L1,20:src/routes.tsx, git cat-file -p HEAD:src/routes.tsx, git whatchanged -p, cp -r . /tmp/x
// Wrongly blocked:
// - a deleted file named without `--` (git diff main tests/old.spec.ts), rg -t md from the root
// - the Grep tool with `glob` but no `path`; the message says to set the path
// - rg --files tests, sed -i '' 's/foo/src/' <spec>, a test title that contains a path such as src/logo
import { existsSync } from 'node:fs'
import { isAbsolute, relative, resolve } from 'node:path'
import { findStarts, gitCommand, insideXargs, parse, readSearch } from './shell-command.mjs'

const {
  tool_name = '',
  tool_input = {},
  cwd,
} = JSON.parse(await new Response(process.stdin).text())
const root = resolve(process.env.CLAUDE_PROJECT_DIR || cwd || process.cwd())
const base = resolve(cwd || root)

const block = (hint) => {
  process.stderr.write(
    `Blocked: test-writer must not read src/. ${hint} Explore the page in the browser instead. ` +
      'If the page cannot be tested without reading its code, report that as a bug for page-builder.',
  )
  process.exit(2)
}

// Looks at the path's folders inside the project. Outside it (another worktree) every folder counts.
const isSource = (path, from = base) => {
  const full = resolve(from, path)
  const inside = relative(root, full)
  const folders = (inside.startsWith('..') || isAbsolute(inside) ? full : inside).split(/[\\/]/)
  return folders.includes('src') && !folders.includes('node_modules')
}
// A search that starts in the project folder, or above it, goes through src/ too.
const holdsSource = (path, from = base) => {
  const fromStart = relative(resolve(from, path), root)
  return !fromStart.startsWith('..') && !isAbsolute(fromStart)
}
const reaches = (path, from) => isSource(path, from) || holdsSource(path, from)

// Can a file name pattern match a file in src/? Not *.spec.ts, *.md or a full name.
const matchesSource = (name) =>
  /[*?[]/.test(name) &&
  !/\.(spec|test)\.\w+$/.test(name) &&
  !/\.(md|json|mjs|ya?ml|html|txt|log|png)$/.test(name)

const expandBraces = (pattern) => {
  const [all, before, options, after] = /^(.*?)\{([^{}]*)\}(.*)$/s.exec(pattern) ?? []
  return all === undefined
    ? [pattern]
    : options.split(',').flatMap((option) => expandBraces(before + option + after))
}
const globReaches = (glob, from) =>
  expandBraces(glob).some((pattern) => {
    const folders = pattern.split('/')
    const name = folders.pop()
    const wild = folders.findIndex((folder) => /[*?[]/.test(folder))
    if (wild < 0) return isSource(pattern, from)
    if (folders.includes('src') && !folders.includes('node_modules')) return true
    // After a wildcard, a folder with a full name (**/tests/…) leads away from src/.
    if (folders.slice(wild).some((folder) => !/[*?[]/.test(folder))) return false
    return holdsSource(folders.slice(0, wild).join('/') || '.', from) && matchesSource(name)
  })

// A path into src/ inside a longer word: HEAD:src/…, --file=src/…, readFileSync('src/…').
const mentionsSource = (word) =>
  /(^|[^\w.-]|\.\/)src\/[\w*[{]/.test(
    word.replaceAll(root, '.').replace(/\S*node_modules\/\S*/g, ''),
  )

const checkGit = (command) => {
  const { sub, args, here } = gitCommand(command)
  const has = (pattern) => args.some((arg) => pattern.test(arg))
  const patch = has(/^(-p|-u|--patch|-U\d+)$/)
  const showsCode =
    /^(diff|show|grep|blame)$/.test(sub) ||
    (sub === 'log' && patch) ||
    (sub === 'stash' && args[0] === 'show' && patch) ||
    (sub === 'format-patch' && has(/^--stdout$/))
  const namesOnly = has(/^(--(stat|shortstat|numstat|name-only|name-status|no-patch)(=.*)?|-s)$/)
  if (!showsCode || (namesOnly && !patch)) return
  if (has(/^:(!|\^|\(exclude\))(\.\/)?src(\/\**)?$/)) return

  const split = args.includes('--') ? args.indexOf('--') : args.length
  const paths = args.slice(split + 1).map((path) => resolve(here, path))
  const before = args.slice(0, split)
  for (const arg of sub === 'grep' ? readSearch(before).paths : before) {
    // main:tests/a.spec.ts is a file in a commit.
    const inCommit = /^[^-:][^:]*:(.*)$/.exec(arg)?.[1]
    if (inCommit !== undefined)
      paths.push(resolve(inCommit.startsWith('.') ? here : root, inCommit))
    else if (!arg.startsWith('-') && existsSync(resolve(here, arg))) paths.push(resolve(here, arg))
  }
  if (!paths.length || paths.some((path) => reaches(path))) {
    block('Limit the git command to a folder, for example: git diff main -- tests/.')
  }
}

const checkSearch = ({ name, args, here, source }) => {
  const { paths, options } = readSearch(args)
  if (paths.some((path) => globReaches(path, here))) block('The search path is in src/.')
  const ripgrep = /^(rg|ag)$/.test(name)
  if (
    !ripgrep &&
    !options.some((option) => /^(-[a-zA-Z]*[rR]|--(dereference-)?recursive$)/.test(option))
  ) {
    return
  }
  const values = (pattern) => options.flatMap((option) => pattern.exec(option)?.[1] ?? [])
  if (values(/^(?:--exclude-dir=|(?:-g|--glob)=!)(?:\.\/)?(src)(?:\/\**)?$/).length) return
  const only = values(/^(?:--include|-g|--glob)=([^!].*)$/)
  if (only.length && !only.flatMap(expandBraces).some(matchesSource)) return
  const starts = paths.length || (ripgrep && source) ? paths : ['.']
  if (starts.some((path) => reaches(path, here))) {
    block('Name the folder to search, for example tests/.')
  }
}

// Does the command list files of the whole project, src/ included?
const listsSource = (command) => {
  if (command.name === 'find') {
    const name = command.args[command.args.findIndex((arg) => /^-i?name$/.test(arg)) + 1]
    const anyName = !command.args.some((arg) => /^-i?name$/.test(arg))
    return (
      findStarts(command).some((path) => holdsSource(path, command.here)) &&
      (anyName || matchesSource(name))
    )
  }
  if (command.name !== 'git') return false
  const { sub, args, here } = gitCommand(command)
  const paths = args.filter((arg) => !arg.startsWith('-'))
  return sub === 'ls-files' && (!paths.length || paths.some((path) => holdsSource(path, here)))
}

const checkCommand = (command) => {
  const { name, args, here, source } = command
  if (name === 'git') return checkGit(command)
  if (/^([efr]?grep|rg|ag)$/.test(name)) return checkSearch(command)
  if (/^(echo|printf)$/.test(name)) return

  if (insideXargs(command) && source && listsSource(source)) {
    block('Name the folder to list, for example: git ls-files tests/.')
  }
  if (name === 'find') {
    if (findStarts(command).some((path) => isSource(path, here))) block('The command names src/.')
    if (args.some((arg) => /^-(exec|execdir|ok)$/.test(arg)) && listsSource(command)) {
      block('Name the folder to list, for example: find tests/.')
    }
    return
  }

  const words = /^(sed|awk)$/.test(name) ? readSearch(args).paths : args
  if (words.some(mentionsSource)) block('The command names src/.')
  // Test titles and URLs are not paths.
  if (/^(npm|node|playwright|prettier|curl)$/.test(name)) return
  if (words.some((word) => !/\s/.test(word) && globReaches(word, here))) {
    block('The command names src/.')
  }
  const listsFolders = name === 'tree' || (name === 'ls' && args.some((arg) => /^-\w*R/.test(arg)))
  const folders = args.filter((arg) => !arg.startsWith('-'))
  if (listsFolders && (folders.length ? folders : ['.']).some((path) => holdsSource(path, here))) {
    block('Name the folder to list, for example tests/.')
  }
}

if (tool_name === 'Bash') {
  parse(String(tool_input.command ?? ''), base).forEach(checkCommand)
} else if (tool_name === 'Grep') {
  const path = tool_input.path || '.'
  if (isSource(path)) block('The search path is in src/.')
  if (holdsSource(path)) block('Set the search path to a folder, for example tests/.')
} else if (tool_name === 'Glob') {
  if (globReaches(String(tool_input.pattern ?? ''), resolve(base, tool_input.path || '.'))) {
    block('Start the pattern with a folder, for example tests/**/*.ts.')
  }
} else if (isSource(tool_input.file_path || '.')) {
  block('The file is in src/.')
}
