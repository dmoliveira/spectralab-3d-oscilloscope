import sharp from 'sharp'

// The supplied sheet has irregular gutters. Keep the cream die-cut borders, including
// the fine tips of the spark and waves. Only remove paper reachable from the outside.
const source = process.argv[2]
if (!source) throw Error('Usage: node scripts/stickers.mjs <original 1254 × 1254 sheet>')
const sheet = sharp(source)
const dimensions = await sheet.metadata()
if (dimensions.width !== 1254 || dimensions.height !== 1254) throw Error('Unexpected sticker sheet size')
const xs = [0, 421, 821, 1254]
const ys = [0, 409, 822, 1254]
const size = 256

async function cut(index) {
  const x = index % 3
  const y = Math.floor(index / 3)
  const left = xs[x]
  const top = ys[y]
  const width = xs[x + 1] - left
  const height = ys[y + 1] - top
  const rgba = await sheet.clone().extract({ left, top, width, height }).ensureAlpha().raw().toBuffer()
  // Close the tiny break in the paper outline over the headphones on print 08.
  if (index === 7) {
    for (let y = 843; y <= 850; y++) rgba.set([251, 242, 214, 255], ((y - top) * width + 681 - left) * 4)
  }
  const queue = [0]
  const visited = new Uint8Array(width * height)
  visited[0] = 1
  function visit(p) {
    if (visited[p]) return
    visited[p] = 1
    const i = p * 4
    if (rgba[i] < 226 || rgba[i + 1] < 215 || rgba[i + 2] < 172) queue.push(p)
    else visited[p] = 2
  }
  for (let j = 0; j < queue.length; j++) {
    const p = queue[j]
    if (p % width) visit(p - 1)
    if (p % width < width - 1) visit(p + 1)
    if (p >= width) visit(p - width)
    if (p < width * (height - 1)) visit(p + width)
  }
  if (queue.length > width * height * 0.65) throw Error(`Open outline on sticker ${index + 1}`)
  for (const p of queue) {
    const i = p * 4
    // Only the one-pixel rim should retain partial coverage, never the sheet numbers.
    const rim =
      visited[p - 1] === 2 || visited[p + 1] === 2 || visited[p - width] === 2 || visited[p + width] === 2
    const alpha = rim ? Math.max(0, Math.min(1, (rgba[i] + rgba[i + 1] - 292) / 161)) : 0
    rgba.set([251, 242, 214, Math.round(alpha * 255)], i)
  }
  const raw = { width, height, channels: 4 }
  const input = await sharp(rgba, { raw })
    .trim({ threshold: 6 })
    .resize(size - 8, size - 8, { fit: 'contain', background: '#0000' })
    .png()
    .toBuffer()
  return { input, top: y * size + 4, left: x * size + 4 }
}
const tiles = await Promise.all(Array.from({ length: 9 }, (_, i) => cut(i)))
await sharp({ create: { width: size * 3, height: size * 3, channels: 4, background: '#0000' } })
  .composite(tiles)
  .webp({ quality: 94, smartSubsample: true })
  .toFile('public/stickers.webp')
