// A static server for dist/ that answers like GitHub Pages does, so e2e tests see real status codes.
// `vite preview` falls back to index.html with 200 for every URL, which would hide a missing route page.
//
// For a request under the base path it tries, in order:
//   1. the exact file
//   2. `<path>.html`                          (Pages serves /a/b from a/b.html, no redirect)
//   3. `<path>/index.html`                    (301 to `<path>/` first if the slash is missing)
//   4. otherwise `404.html` with status 404
//
// Usage: node scripts/serve-pages.mjs [--port 4173]

import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE = '/ui-automation-playground/'
const DIST = fileURLToPath(new URL('../dist', import.meta.url))

const portFlag = process.argv.indexOf('--port')
const portArg = portFlag === -1 ? NaN : Number(process.argv[portFlag + 1])
const PORT = Number.isInteger(portArg) && portArg > 0 ? portArg : 4173

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.pdf': 'application/pdf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

async function isFile(path) {
  try {
    return (await stat(path)).isFile()
  } catch {
    return false
  }
}

function send(res, status, file, method) {
  res.writeHead(status, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream' })
  if (method === 'HEAD') return res.end()
  createReadStream(file).pipe(res)
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost')
  const notFound = () => send(res, 404, join(DIST, '404.html'), req.method)

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405).end()
    return
  }
  if (url.pathname === BASE.slice(0, -1)) {
    res.writeHead(301, { Location: BASE + url.search }).end()
    return
  }
  if (!url.pathname.startsWith(BASE)) return notFound()

  let rel
  try {
    rel = decodeURIComponent(url.pathname.slice(BASE.length))
  } catch {
    return notFound()
  }
  const target = normalize(join(DIST, rel))
  if (target !== DIST && !target.startsWith(DIST + sep)) return notFound()

  if (rel.endsWith('/') || rel === '') {
    const index = join(target, 'index.html')
    return (await isFile(index)) ? send(res, 200, index, req.method) : notFound()
  }
  if (await isFile(target)) return send(res, 200, target, req.method)
  if (await isFile(`${target}.html`)) return send(res, 200, `${target}.html`, req.method)
  if (await isFile(join(target, 'index.html'))) {
    res.writeHead(301, { Location: `${url.pathname}/${url.search}` }).end()
    return
  }
  return notFound()
})

server.listen(PORT, () => {
  console.log(`Serving dist/ like GitHub Pages at http://localhost:${PORT}${BASE}`)
})
