// PreToolUse hook for the test-writer agent: it tests pages "blind",
// so attempts to read the application source (src/) are blocked.
// This guards against slips, it is not a sandbox: a command built to hide the path can still get through.
import { isAbsolute, relative, resolve } from 'node:path'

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

// The path's folders inside the project. Outside it (another worktree) every folder counts.
const foldersOf = (path) => {
  const full = resolve(base, path)
  const inside = relative(root, full)
  return (inside.startsWith('..') || isAbsolute(inside) ? full : inside)
    .split(/[\\/]/)
    .filter(Boolean)
}
const isSource = (path) => {
  const folders = foldersOf(path)
  return folders.includes('src') && !folders.includes('node_modules')
}
// A search that starts in the project folder, or above it, goes through src/ too.
const holdsSource = (path) => {
  const fromStart = relative(resolve(base, path), root)
  return !fromStart.startsWith('..') && !isAbsolute(fromStart)
}

if (tool_name === 'Bash') {
  const command = String(tool_input.command ?? '').replaceAll(root + '/', '')
  const withoutPackages = command.replace(/\S*node_modules\/\S*/g, '')

  // `src` as a whole folder name: src, src/…, ./src, HEAD:src/… — but not src="…" or my-src.
  if (/(^|[^\w.-]|\.\/)src(?![\w=-])/.test(withoutPackages)) block('The command names src/.')

  for (const part of withoutPackages.split(/\|\||&&|[;\n]/)) {
    const named = /(^|[\s'"/])(tests|docs|scripts|dist|\.claude|\.github)(?=[\s'"/]|$)/.test(part)
    const [first] = part.split('|')
    const searchesFolders =
      /^\s*(rg|ag)\s/.test(first) || /\bgrep\s+(\S+\s+)*?(-[a-zA-Z]*[rR]|--recursive)/.test(first)
    if (searchesFolders && !named) block('Name the folder to search, for example tests/.')

    const showsCode =
      /\bgit\s+(-\S+\s+)*(diff|show|grep|blame)\b/.test(part) ||
      /\bgit\s+(-\S+\s+)*log\b.*\s(-p|-u|--patch)\b/.test(part)
    if (showsCode && !named && !/--(stat|name-only|name-status)\b/.test(part)) {
      block('Limit the git command to a folder, for example: git diff main -- tests/.')
    }
  }
} else if (tool_name === 'Grep') {
  const path = tool_input.path || '.'
  if (isSource(path)) block('The search path is in src/.')
  if (holdsSource(path)) block('Set the search path to a folder, for example tests/.')
} else if (tool_name === 'Glob') {
  // The part of the pattern before the first wildcard is where the search starts.
  const fixed = String(tool_input.pattern ?? '').split(/[*?[{]/)[0]
  const start = resolve(base, tool_input.path || '.', fixed.replace(/[^/]*$/, ''))
  const pattern = String(tool_input.pattern ?? '')
  if (isSource(start) || /(^|[/{,])src(?=[/},]|$)/.test(pattern)) block('The pattern is in src/.')
  if (holdsSource(start) && pattern.includes('**')) {
    block('Start the pattern with a folder, for example tests/**/*.ts.')
  }
} else if (isSource(tool_input.file_path || '.')) {
  block('The file is in src/.')
}
