import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const hash = createHash('sha256')
const packages = [
  'three',
  'preact',
  'zod',
  'lucide-preact',
  '@fontsource-variable/inter',
  '@fontsource/ibm-plex-mono',
]
const notices = await Promise.all(
  packages.map(async (pkg) => `${pkg}\n${await readFile(`node_modules/${pkg}/LICENSE`, 'utf8')}`),
)
await writeFile('dist/third-party-licences.txt', notices.join('\n\n'))
const pages = ['index.html', 'customise.html', 'stickers.html', 'maths.html', 'learn.html', 'analysis.html']
const files = ['./', ...pages.map((page) => `./${page}`)]
const template = await readFile('dist/index.html', 'utf8')
hash.update(template)
for (const f of (await readdir('dist', { recursive: true, withFileTypes: true })).filter(
  (e) => e.isFile() && e.name !== 'sw.js' && !pages.includes(e.name),
)) {
  const path = `${f.parentPath}/${f.name}`
  hash.update(await readFile(path))
  files.push(`./${path.split('dist/').pop()}`)
}
const digest = hash.digest('hex').slice(0, 12)
const build = (process.env.GITHUB_SHA || digest).slice(0, 7)
// Distinct paths also reach visitors whose previous worker ignores query strings.
const html = template.replace('<html ', `<html data-build="${build}" `)
await Promise.all(pages.map((page) => writeFile(`dist/${page}`, html)))
await writeFile(
  'dist/sw.js',
  `
const cacheName = "spectralab-${digest}"
const files = ${JSON.stringify(files)}
async function install() {
  const cache = await caches.open(cacheName)
  // A previous HTML response can still be fresh in the browser's HTTP cache.
  await cache.addAll(files.map(path => new Request(path, { cache: 'reload' })))
  await self.skipWaiting()
}
async function activate() {
  for (const key of await caches.keys()) {
    if (key.startsWith('spectralab-') && key !== cacheName) await caches.delete(key)
  }
  await self.clients.claim()
  for (const client of await self.clients.matchAll({ type: 'window' })) {
    client.postMessage({ type: 'spectralab:ready', build: ${JSON.stringify(build)} })
  }
}
async function respond(request) {
  const cache = await caches.open(cacheName)
  const cached = () => cache.match(request, { ignoreSearch: true, ignoreVary: true })
  if (request.mode !== 'navigate') return (await cached()) ?? fetch(request)
  const online = await fetch(request, { cache: 'no-cache', signal: AbortSignal.timeout(5000) }).catch(() => null)
  if (online?.ok) return online
  return (await cached()) ?? online ?? Response.error()
}
self.addEventListener('install', event => event.waitUntil(install()))
self.addEventListener('activate', event => event.waitUntil(activate()))
self.addEventListener('fetch', event => {
  if (event.request.method === 'GET' && event.request.url.startsWith(self.registration.scope)) {
    event.respondWith(respond(event.request))
  }
})
`,
)
