// PostToolUse hook: after an agent edits a TypeScript file, lint it and typecheck the project.
// Exit code 2 sends the errors back to the agent so it fixes them right away.
import { execSync } from 'node:child_process'

const input = JSON.parse(await new Response(process.stdin).text())
const file = input.tool_input?.file_path ?? ''
if (!/\.(ts|tsx)$/.test(file)) process.exit(0)

try {
  execSync(`npx oxlint "${file}"`, { stdio: 'pipe' })
  execSync('npm run --silent typecheck', { stdio: 'pipe' })
} catch (error) {
  process.stderr.write(`Checks failed after editing ${file}:\n${error.stdout}${error.stderr}`)
  process.exit(2)
}
