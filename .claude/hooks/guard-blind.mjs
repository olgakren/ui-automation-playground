// PreToolUse hook for the test-writer agent: it tests pages "blind",
// so any attempt to read the application source (src/) is blocked.
const input = JSON.parse(await new Response(process.stdin).text())
const { file_path = '', path = '', pattern = '', command = '' } = input.tool_input ?? {}
const touched = [file_path, path, pattern, command].join(' ')

if (/(^|[\s/'"=])src\//.test(touched)) {
  process.stderr.write(
    'Blocked: test-writer must not read src/. Explore the page in the browser instead. ' +
      'If the page cannot be tested without reading its code, report that as a bug for page-builder.',
  )
  process.exit(2)
}
