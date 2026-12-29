import { defineConfig, devices } from '@playwright/test'

// Each parallel worktree session sets its own port (E2E_PORT=4174 claude), so `reuseExistingServer`
// never picks up another worktree's build. Unset or empty → 4173, as before. A set but invalid value
// throws instead of falling back: a silent 4173 could run green against another worktree's server.
const rawPort = process.env.E2E_PORT
const PORT = rawPort ? Number(rawPort) : 4173
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) {
  throw new Error(`E2E_PORT must be an integer from 1024 to 65535, got "${rawPort}"`)
}

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  // Always, not only in CI: with a leftover `test.only`, a local run would pass on that one test.
  forbidOnly: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    // Trailing slash matters: page.goto('forms/layouts') resolves under the base path.
    baseURL: `http://localhost:${PORT}/ui-automation-playground/`,
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // Tests run against the production build, the same files GitHub Pages serves, through a
  // server that answers like Pages (real 404s, no SPA fallback). `vite preview` would not.
  webServer: {
    command: `npm run build && npm run serve:pages -- --port ${PORT}`,
    url: `http://localhost:${PORT}/ui-automation-playground/`,
    // `npm run verify` sets E2E_OWN_SERVER: a server already on the port may serve an old build,
    // so the run fails there instead of reusing it.
    reuseExistingServer: !process.env.CI && !process.env.E2E_OWN_SERVER,
    timeout: 120_000,
  },
})
