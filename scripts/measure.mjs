import { parseArgs } from 'node:util'
import { preview } from 'vite'
import { chromium } from 'playwright'

const {
  values: { software, reverse },
} = parseArgs({ options: { software: { type: 'boolean' }, reverse: { type: 'boolean' } } })

async function measure(p, material) {
  const cdp = await p.context().newCDPSession(p)
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 50,
    downloadThroughput: 1250000,
    uploadThroughput: 1250000,
  })
  await p.goto(`http://127.0.0.1:4194/spectralab-3d-oscilloscope/?diagnostics=${material.toLowerCase()}`)
  await p.waitForFunction(() => {
    if (document.querySelector('main.fallback')) throw Error('WebGL2 unavailable; cannot measure the 3D bench')
    const part = document.querySelector('#bench')?.inspectPart?.('b.phase')
    return part?.index > 0 && part.calls > 0
  })
  const setup = await p.evaluate(() => {
    const canvas = document.querySelector('#bench'),
      gl = canvas.getContext('webgl2')
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const { caseMaterial, calls, triangles } = canvas.inspectPart('b.phase')
    return {
      ms: performance.now(),
      renderer: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
      bytes: performance.getEntriesByType('resource').reduce((sum, r) => sum + r.encodedBodySize, 0),
      caseMaterial,
      width: canvas.width,
      height: canvas.height,
      calls,
      triangles,
    }
  })
  console.log(setup)
  if (setup.caseMaterial !== `Mesh${material}Material`)
    throw Error('Unexpected material. Run npm run build first.')
  const fallback = /swiftshader|llvmpipe|softpipe|lavapipe|software|basic render driver/i
  if (!setup.renderer || (software ? !/swiftshader/i.test(setup.renderer) : fallback.test(setup.renderer))) {
    throw Error(`Expected ${software ? 'SwiftShader' : 'hardware WebGL2'}; got ${setup.renderer}`)
  }
  const box = await p.locator('#bench').boundingBox()
  await p.mouse.move(box.x + 2, box.y + 10)
  await p.mouse.down()
  const frames = await p.evaluate(async () => {
    const el = document.querySelector('#bench')
    const b = el.getBoundingClientRect()
    const width = el.width
    const drag = (x) =>
      el.dispatchEvent(
        new PointerEvent('pointermove', {
          pointerId: 1,
          clientX: b.left + 2 + x,
          clientY: b.top + 10,
          buttons: 1,
        }),
      )
    // Clear the drag threshold before timing. Count only callbacks with a new Three.js render.
    drag(4)
    const start = await new Promise(requestAnimationFrame)
    let { frame } = el.inspectPart('b.phase')
    let last = start,
      now = start,
      rearVisits = 0,
      scaledFrames = 0,
      behind = false
    const times = []
    while (now - start < 60000) {
      drag(280 * (1 - Math.cos(((now - start) * Math.PI) / 5000)))
      now = await new Promise(requestAnimationFrame)
      const part = el.inspectPart('b.phase')
      if (part.frame === frame) continue
      frame = part.frame
      times.push(now - last)
      last = now
      if (el.width < width) scaledFrames++
      const rear = part.camera[2] < 0
      if (rear && !behind) rearVisits++
      behind = rear
    }
    if (rearVisits !== 6 || behind) throw Error(`Incomplete orbit: ${rearVisits} rear visits`)
    times.sort((a, b) => a - b)
    return {
      frames: times.length,
      scaledFrames,
      averageFPS: (times.length * 1000) / (now - start),
      p50: times[Math.floor(times.length * 0.5)],
      p95: times[Math.floor(times.length * 0.95)],
    }
  })
  await p.mouse.up()
  const restored = await p
    .locator('#bench')
    .evaluate((el, { width, height }) => el.width === width && el.height === height, setup)
  if (!restored) throw Error('Bench resolution did not recover after the drag')
  console.log(frames)
}

const server = await preview({ preview: { host: '127.0.0.1', port: 4194, strictPort: true } })
let browser
try {
  // Full Chromium's headless mode can use the host GPU; headless shell defaults to SwiftShader.
  browser = await chromium.launch({
    channel: 'chromium',
    args: software ? ['--use-angle=swiftshader'] : ['--enable-gpu'],
  })
  console.log({ browser: browser.version() })
  const materials = ['Standard', 'Lambert']
  if (reverse) materials.reverse()
  for (const material of materials) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' })
    await measure(page, material)
    await page.close()
  }
} finally {
  await browser?.close()
  await server.close()
}
