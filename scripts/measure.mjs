import { preview } from 'vite'
import { chromium } from 'playwright'

const server = await preview({ preview: { host: '127.0.0.1', port: 4194, strictPort: true } })
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' })
try {
  const cdp = await p.context().newCDPSession(p)
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 50,
    downloadThroughput: 1250000,
    uploadThroughput: 1250000,
  })
  await p.goto('http://127.0.0.1:4194/spectralab-3d-oscilloscope/?diagnostics=1')
  await p.waitForFunction(() => document.querySelector('#bench')?.inspectPart?.('b.phase')?.index > 0)
  const setup = await p.evaluate(() => {
    const canvas = document.querySelector('#bench'),
      gl = canvas.getContext('webgl2')
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const { calls, triangles } = canvas.inspectPart('b.phase')
    return {
      ms: performance.now(),
      renderer: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
      bytes: performance.getEntriesByType('resource').reduce((sum, r) => sum + r.encodedBodySize, 0),
      calls,
      triangles,
    }
  })
  console.log({ browser: browser.version(), ...setup })
  const box = await p.locator('#bench').boundingBox()
  await p.mouse.move(box.x + 2, box.y + 10)
  await p.mouse.down()
  const frames = await p.evaluate(async () => {
    const el = document.querySelector('#bench'),
      start = performance.now()
    const yaw = el.inspectPart('b.phase').camera[0]
    const times = []
    let last = start
    const b = el.getBoundingClientRect()
    const drag = (type, x) =>
      el.dispatchEvent(
        new PointerEvent(type, { pointerId: 1, clientX: b.left + x, clientY: b.top + 10, button: 0 }),
      )
    let moved = false
    while (last < start + 60000) {
      const now = await new Promise(requestAnimationFrame)
      times.push(now - last)
      last = now
      drag('pointermove', 2 + 280 * (1 - Math.cos(((now - start) * Math.PI) / 5000)))
      if (Math.abs(el.inspectPart('b.phase').camera[0] - yaw) > 100) moved = true
    }
    if (!moved) throw Error('No orbit recorded')
    times.sort((a, b) => a - b)
    return {
      frames: times.length,
      averageFPS: (times.length * 1000) / (last - start),
      p50: times[Math.floor(times.length * 0.5)],
      p95: times[Math.floor(times.length * 0.95)],
    }
  })
  await p.mouse.up()
  console.log(frames)
} finally {
  await browser.close()
  await server.close()
}
