import { defineConfig, devices } from '@playwright/test'

const PORT = 4173

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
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
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
