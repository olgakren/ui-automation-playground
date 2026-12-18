import { existsSync } from 'node:fs'
import { copyFile, mkdir } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'

import react from '@vitejs/plugin-react'
import { createServer, defineConfig, type Plugin } from 'vite'

/**
 * GitHub Pages has no SPA fallback. To make every app route answer with HTTP 200, the build
 * writes a copy of index.html per route as `<path>.html` (Pages serves `/a/b` from `a/b.html`
 * without a redirect). Unknown URLs fall through to `404.html`, which also boots the app,
 * so they still render the not-found page — with a real HTTP 404.
 */
function routePages(): Plugin {
  let outDir = 'dist'
  let root = process.cwd()

  return {
    name: 'route-pages',
    apply: 'build',
    configResolved(config) {
      root = config.root
      outDir = resolve(config.root, config.build.outDir)
    },
    async closeBundle() {
      // Rollup also calls this after a failed build; don't hide the real error behind ENOENT.
      if (!existsSync(join(outDir, 'index.html'))) return

      // Read the routes from the same list the router uses, so the two can never drift.
      const server = await createServer({
        root,
        configFile: false,
        logLevel: 'error',
        appType: 'custom',
        server: { middlewareMode: true, hmr: false, ws: false },
      })
      let paths: string[]
      try {
        const routes = await server.ssrLoadModule('/src/routes.tsx')
        paths = (routes.allPages as { path: string }[]).map((page) => page.path)
      } finally {
        await server.close()
      }

      const deepLinks = paths.filter((path) => path !== '')
      if (deepLinks.length === 0) {
        throw new Error('route-pages: no routes found in src/routes.tsx')
      }
      for (const path of deepLinks) {
        if (/[:*]/.test(path) || path.startsWith('/') || path.endsWith('/')) {
          throw new Error(
            `route-pages: "${path}" is not a plain static path; dynamic routes need another solution`,
          )
        }
      }

      const index = join(outDir, 'index.html')
      for (const path of deepLinks) {
        const target = join(outDir, `${path}.html`)
        await mkdir(dirname(target), { recursive: true })
        await copyFile(index, target)
      }
      await copyFile(index, join(outDir, '404.html'))
    },
  }
}

// The site is served from https://<user>.github.io/ui-automation-playground/
export default defineConfig({
  base: '/ui-automation-playground/',
  plugins: [react(), routePages()],
})
