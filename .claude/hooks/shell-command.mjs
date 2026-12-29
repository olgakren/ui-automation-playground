// Splits a Bash command into words, so a guard can tell a path from a search text or a commit message.
// Not a full shell: variables, loops and files listed by `$(…)` are not followed.
import { basename, resolve } from 'node:path'

const TOKEN =
  /(?<skip>\\\n|[ \t\r]+|#[^\n]*)|(?<write>\d*>>?\|?(&[\d-])?|&>>?)|(?<read><{1,3})|(?<pipe>\|(?!\|)&?)|(?<end>\|\||&&?|[;()\n`])|(?<word>(\\[^]|'[^']*'|"(\\[^]|[^"\\])*"|[^\s;&|()<>`'"\\])+)|[^]/g
const HEREDOC = /(<<-?\s*(['"]?)(\w+)\2[^\n]*)\n([^\n]*\n)*?\s*\3[ \t]*(?=\n|$)/g
const WRAPPER = /^(then|do|else|if|while|!|\{|time|timeout|command|nohup|env|npx|exec|\w+=.*)$/s

// Returns [{ name, args, writes, here, source }]: `writes` are the files it redirects to,
// `here` is the folder it runs in, `source` is the command that pipes into it.
export function parse(text, cwd) {
  const commands = []
  const folders = []
  let here = cwd
  let words = []
  let writes = []
  let source = null
  let target = words

  const unquote = (raw) =>
    raw
      .replace(/\\([^])|'([^']*)'|"((?:\\[^]|[^"\\])*)"/g, (_, escaped, single, double) => {
        if (double === undefined) return escaped === '\n' ? '' : (escaped ?? single)
        for (const [, inner] of double.matchAll(/\$\(([^()]*)/g))
          commands.push(...parse(inner, here))
        return double.replace(/\\(["\\$`])/g, '$1')
      })
      .replace(/^\$\{?(PWD|CLAUDE_PROJECT_DIR)\}?(?=\/|$)/, (_, name) =>
        name === 'PWD' ? here : process.env.CLAUDE_PROJECT_DIR || cwd,
      )

  const finish = (pipes) => {
    while (WRAPPER.test(words[0] ?? '')) {
      words.shift()
      while (/^(-|\d+[smh]?$)/.test(words[0] ?? '')) words.shift()
    }
    const [first = '', ...args] = words
    const command = { name: basename(first), args, writes, here, source }
    if (first || writes.length) commands.push(command)
    if (first === 'cd' && args[0] !== '-') here = resolve(here, args[0] ?? '/')
    if (/^(ba|z)?sh$/.test(command.name) && args[0]?.endsWith('c')) {
      commands.push(...parse(args[1] ?? '', here))
    }
    source = pipes ? command : null
    target = words = []
    writes = []
  }

  for (const { 0: raw, 3: stream, groups } of text.replace(HEREDOC, '$1').matchAll(TOKEN)) {
    if (groups.word) {
      target.push(unquote(raw))
      target = words
    } else if (groups.write) {
      // `2>&1` names a stream, not a file.
      if (!stream) target = writes
    } else if (groups.pipe) finish(true)
    else if (groups.end) {
      finish(false)
      if (raw === '(') folders.push(here)
      if (raw === ')') here = folders.pop() ?? here
    }
  }
  finish(false)
  return commands
}

// The command that xargs runs, or null.
export function insideXargs({ name, args }) {
  if (name !== 'xargs') return null
  let i = 0
  while (args[i]?.startsWith('-')) i += /^-[nILPsEd]$/.test(args[i]) ? 2 : 1
  return { name: basename(args[i] ?? ''), args: args.slice(i + 1) }
}

// The git subcommand, its arguments and the folder it runs in (`git -C <folder>`).
export function gitCommand({ args, here }) {
  let i = 0
  while (args[i]?.startsWith('-')) {
    if (args[i] === '-C') here = resolve(here, args[i + 1] ?? '')
    i += /^-[Cc]$/.test(args[i]) ? 2 : 1
  }
  return { sub: args[i] ?? '', args: args.slice(i + 1), here }
}

// Splits the arguments of a search (grep, rg, ag) or of sed and awk: the first one is not a path.
const TAKES_VALUE =
  /^(-[a-zA-Z]*[efmABCgtd]|--(regexp|file|include|exclude|exclude-dir|glob|type|max-count|context))$/
export function readSearch(args) {
  const paths = []
  const options = []
  let hasText = false
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (/^-./.test(arg)) {
      if (/^(-[a-zA-Z]*[ef]|--(regexp|file)(=.*)?)$/.test(arg)) hasText = true
      options.push(TAKES_VALUE.test(arg) ? `${arg}=${args[++i] ?? ''}` : arg)
    } else if (hasText) paths.push(arg)
    else hasText = true
  }
  return { paths, options }
}

// Where `find` starts: the arguments before its first condition.
export function findStarts({ args }) {
  const end = args.findIndex((arg) => /^[-(!]/.test(arg))
  const starts = end < 0 ? args : args.slice(0, end)
  return starts.length ? starts : ['.']
}
