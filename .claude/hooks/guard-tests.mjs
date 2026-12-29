// PreToolUse hook for the page-builder agent: it must not change the tests or what checks them,
// so a failing test is answered by fixing the page, never by weakening the test.
// This guards against slips, it is not a sandbox: a script that writes the file can still get through.
import { isAbsolute, relative, resolve } from 'node:path'

const {
  tool_name = '',
  tool_input = {},
  cwd,
} = JSON.parse(await new Response(process.stdin).text())
const root = resolve(process.env.CLAUDE_PROJECT_DIR || cwd || process.cwd())

const PROTECTED = String.raw`(tests\/|tests(?=["'\s]|$)|playwright\.config\.ts|scripts\/check-tests\.mjs)`

const block = () => {
  process.stderr.write(
    'Blocked: page-builder must not change tests/, playwright.config.ts or scripts/check-tests.mjs. ' +
      'Fix the page instead. If the test itself is wrong, say so in your report: test-writer changes it.',
  )
  process.exit(2)
}

if (tool_name === 'Bash') {
  const command = String(tool_input.command ?? '').replaceAll(root + '/', '')
  const target = String.raw`["']?(\S*\/)?` + PROTECTED
  const redirects = new RegExp(String.raw`>{1,2}\s*` + target)
  const changes = new RegExp(
    String.raw`(^|[\s;&|(])(rm|mv|cp|tee|truncate|touch|patch|unlink|sed\s+(-\S+\s+)*(-[a-zA-Z]*i|--in-place)|perl\s+-\S*i|git\s+(checkout|restore|rm|mv|apply)|prettier\s+(\S+\s+)*(--write|-w))\b[^;&|\n]*?[\s"'/]` +
      PROTECTED,
  )
  if (redirects.test(command) || changes.test(command)) block()
} else if (/Edit|Write/.test(tool_name)) {
  const path = tool_input.file_path || tool_input.notebook_path
  if (path) {
    const full = resolve(cwd || root, path)
    const inside = relative(root, full)
    const shown = inside.startsWith('..') || isAbsolute(inside) ? full : inside
    if (new RegExp(String.raw`(^|\/)` + PROTECTED).test(shown.replaceAll('\\', '/'))) block()
  }
}
