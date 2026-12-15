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
const files = ['./']
for (const f of (await readdir('dist', { recursive: true, withFileTypes: true })).filter(
  (e) => e.isFile() && e.name !== 'sw.js',
)) {
  const path = `${f.parentPath}/${f.name}`
  hash.update(await readFile(path))
  files.push(`./${path.split('dist/').pop()}`)
}
const name = 'spectralab-' + hash.digest('hex').slice(0, 12)
await writeFile(
  'dist/sw.js',
  `
const cacheName=${JSON.stringify(name)}
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(${JSON.stringify(files)}))))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('spectralab-')&&key!==cacheName)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))
 e.respondWith(caches.open(cacheName).then(async c=>(await c.match(e.request,{ignoreSearch:true,ignoreVary:true}))||fetch(e.request)))
})
`,
)
