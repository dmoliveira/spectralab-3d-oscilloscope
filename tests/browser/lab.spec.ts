import { expect, test, type Page } from '@playwright/test'

async function entry(page: Page, label: string, n: number) {
  const field = page.getByLabel(label, { exact: true })
  await field.fill(String(n))
  await field.press('Enter')
}
function button(p: Page, name: string) {
  return p.getByRole('button', { name, exact: true })
}
function pass(p: Page) {
  return p.getByText('Measured successfully', { exact: false })
}
async function fallback(p: Page) {
  await p.addInitScript(() => {
    const ctx = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (type: string, ...args: unknown[]) {
        return type === 'webgl2' ? null : Reflect.apply(ctx, this, [type, ...args])
      },
    })
  })
}
test.describe('Beginner help without WebGL', () => {
  test.use({ hasTouch: true })
  test('tap a screen or use keyboard hints, practise, then return to the same setting', async ({
    page,
    browserName,
  }) => {
    await fallback(page)
    await page.setViewportSize({ width: 320, height: 740 })
    await page.goto('./learn.html')
    const heading = page.locator('aside h2')
    await expect(button(page, 'Learn')).toHaveAttribute('aria-pressed', 'true')
    await page.locator('#scope').tap()
    await expect(heading).toHaveText('Oscilloscope')
    await button(page, 'All parts').tap()
    const entry = button(page, 'A Frequency')
    // macOS WebKit uses Option-Tab to include buttons in keyboard navigation.
    const tab = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab'
    await entry.focus()
    await entry.press(tab)
    await expect(button(page, 'A Peak')).toBeFocused()
    await expect(page.getByRole('tooltip')).toContainText('centre to a crest')
    await page.keyboard.press(`Shift+${tab}`)
    await expect(page.getByRole('tooltip')).toContainText('440 Hz')
    await page.keyboard.press('Enter')
    await expect(heading).toHaveText('A Frequency')
    const practice = page.getByRole('slider', { name: 'Practice A Frequency' })
    await practice.press('End')
    await expect(practice).toHaveAttribute('aria-valuetext', '880 Hz')
    expect(await page.locator('.drawerBody').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
    await button(page, 'Open channel A controls').tap()
    await expect(page.getByLabel('A Frequency exact')).toHaveValue('440')
    const help = button(page, 'Explain A Frequency')
    await help.tap()
    await expect(heading).toHaveText('A Frequency')
    await page.keyboard.press('Escape')
    await expect(help).toBeFocused()
  })
})

test('nested Pages path, muted lesson, undo, sharing, interrupted links and audio', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  await page.goto('./')
  await expect(button(page, 'Enable audio')).toBeVisible()
  await button(page, 'Try it').click()
  await expect(page.getByText(/Residual: 0.565/)).toBeVisible()
  await entry(page, 'B Phase exact', 180)
  await expect(pass(page)).toBeVisible()
  await button(page, 'Undo').click()
  await expect(page.getByLabel('B Phase exact')).toHaveValue('0')
  const slider = page.getByRole('slider', { name: 'B Phase' })
  await slider.focus()
  for (let i = 0; i < 18; i++) await slider.press('PageUp')
  await expect(pass(page)).toBeVisible()
  await button(page, 'Enable audio').click()
  await expect(button(page, 'Mute audio')).toBeVisible()
  await button(page, 'Try 442 Hz').click()
  await expect(page.getByText(/Peak spacing: 0\.5/)).toBeVisible()
  await button(page, 'Share').click()
  const url = await page.getByLabel('Experiment link').inputValue()
  expect(url).toContain('/spectralab-3d-oscilloscope/#p=')
  await page.goto(url)
  await page.reload()
  await expect(button(page, 'Enable audio')).toBeVisible()
  await button(page, 'Controls').click()
  await button(page, 'B').click()
  await expect(page.getByLabel('B Frequency exact')).toHaveValue('442')
  await page.evaluate(() => {
    location.hash = 'p=broken'
  })
  await expect(page.getByRole('status')).toContainText('Invalid preset')
  await expect(page.getByLabel('B Frequency exact')).toHaveValue('442')
  expect(errors).toEqual([])
})

test('Lab 01 explains half-cycle reciprocals and only credits adjacent rising crossings', async ({ page }) => {
  await page.goto('./#lab=1')
  const panel = page.locator('aside')
  await button(page, 'Pause').click()
  await entry(page, 'Cursor 2 (s)', 0.25)
  await expect(panel).toContainText('Δt 250 ms · 1/Δt 4 Hz · Δy 0 u')
  await expect(panel).toContainText('One zero crossing rises and the other falls')
  await expect(panel).toContainText('half a cycle')
  await expect(panel).toContainText('4 Hz instead of 2 Hz')
  await expect(pass(page)).toHaveCount(0)
  await button(page, 'Analysis').click()
  await expect(page.locator('.workspace-readings')).toContainText('half a cycle')
  await button(page, 'Inspect').click()
  await entry(page, 'Cursor 1 (s)', 0.5)
  await expect(panel).toContainText('Δt -250 ms · 1/Δt 4 Hz')
  await expect(panel).toContainText('half a cycle')
  await button(page, 'Guided labs').click()
  await expect(panel).toContainText('0 of 11 completed')
  await button(page, 'Back to lab').click()
  await entry(page, 'Cursor 2 (s)', 1)
  await expect(panel).toContainText('Δt 500 ms · 1/Δt 2 Hz')
  await expect(panel).not.toContainText('half a cycle')
  await expect(pass(page)).toBeVisible()
})

test('only completed labs count, and attempts and skips survive a reload until reset', async ({ page }) => {
  await fallback(page)
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('./#lab=1')
  const labs = page.locator('.lab-item')
  const list = button(page, 'Guided labs')
  await button(page, 'Skip').click()
  await entry(page, 'A Peak exact', 0.35)
  await list.click()
  await expect(labs.nth(0)).toContainText('Skipped')
  await expect(labs.nth(1)).toContainText('Attempted')
  await expect(page.locator('aside')).toContainText('0 of 11 completed')
  await labs.nth(2).click()
  await entry(page, 'A Phase exact', 90)
  await expect(pass(page)).toBeVisible()
  await button(page, 'Restart').click()
  await button(page, 'Skip').click()
  await page.reload()
  await expect(page.getByText('Lab 01 / 11')).toBeVisible()
  await list.click()
  await expect(page.locator('aside')).toContainText('1 of 11 completed')
  await expect(labs.nth(0)).toContainText('Skipped')
  await expect(labs.nth(1)).toContainText('Attempted')
  await expect(labs.nth(2)).toContainText('Completed')
  await expect(labs.nth(3)).not.toContainText(/Skipped|Attempted|Completed/)
  const overflow = await page.locator('.drawerBody').evaluate((n) => n.scrollWidth - n.clientWidth)
  expect(overflow).toBeLessThanOrEqual(1)
  await labs.nth(0).click()
  await entry(page, 'Cursor 2 (s)', 0.25)
  await list.click()
  await expect(labs.nth(0)).toContainText('Attempted')
  await button(page, 'Back to lab').click()
  await entry(page, 'Cursor 2 (s)', 0.5)
  await expect(pass(page)).toBeVisible()
  await list.click()
  await expect(labs.nth(0)).toContainText('Completed')
  await expect(page.locator('aside')).toContainText('2 of 11 completed')
  await button(page, 'Reset lesson progress').click()
  await page.reload()
  await expect(page.getByText('Lab 01 / 11')).toBeVisible()
  await list.click()
  await expect(page.locator('aside')).toContainText('0 of 11 completed')
  await expect(labs.filter({ hasText: /Skipped|Attempted|Completed/ })).toHaveCount(0)
})

test('the 442 Hz demonstration earns no progress, even after restoring a snapshot', async ({ page }) => {
  // Keep this multi-restart progress check independent of software WebGL speed.
  await fallback(page)
  await page.goto('./')
  await button(page, 'Try it').click()
  await entry(page, 'B Phase exact', 180)
  await expect(pass(page)).toBeVisible()
  await button(page, 'Try 442 Hz').click()
  const panel = page.locator('aside')
  const demo = panel.getByText('Demonstration', { exact: true })
  await expect(demo).toBeVisible()
  await expect(panel).toContainText('Peak spacing: 0.5 s (measured)')
  await button(page, 'Pause').click()
  await entry(page, 'B Frequency exact', 438)
  await expect(panel).toContainText('Peak spacing: 0.5 s (measured)')
  await expect(pass(page)).toHaveCount(0)
  await button(page, 'Notebook').click()
  await page.getByLabel('Snapshot name').fill('Worked example')
  await button(page, 'Save snapshot').click()
  const saved = button(page, 'Worked example')
  await expect(saved).toBeVisible()
  await page.goto('./index.html#lab=5')
  await expect(page.getByLabel('B Phase exact')).toHaveValue('0')
  await button(page, 'Notebook').click()
  await saved.click()
  await expect(demo).toBeVisible()
  await button(page, 'Pause').click()
  await expect(pass(page)).toHaveCount(0)
  await button(page, 'Guided labs').click()
  await expect(panel).toContainText('1 of 11 completed')
  await expect(page.locator('.lab-item').nth(5)).not.toContainText(/Attempted|Skipped|Completed/)
  await button(page, 'Back to lab').click()
  await button(page, 'Try it yourself').click()
  await expect(demo).toHaveCount(0)
  await expect(page.getByLabel('B Frequency exact')).toHaveValue('445')
  await expect(panel).toContainText('Peak spacing: 0.2 s (measured)')
  for (const hz of [438, 442]) {
    await entry(page, 'B Frequency exact', hz)
    await expect(pass(page)).toBeVisible()
    await button(page, 'Guided labs').click()
    await expect(panel).toContainText('2 of 11 completed')
    await button(page, 'Back to lab').click()
    await button(page, 'Restart').click()
    await expect(page.getByLabel('B Frequency exact')).toHaveValue('445')
    await expect(pass(page)).toHaveCount(0)
  }
  await button(page, 'Notebook').click()
  await saved.click()
  await expect(demo).toBeVisible()
  await expect(pass(page)).toHaveCount(0)
})

test('calibrated 3D drag, occlusion, cancellation and stable camera', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Chromium WebGL2 reference')
  await page.goto('./?diagnostics=1#lab=5')
  type Pick = {
    x: number
    y: number
    camera: number[]
    rms: number
    angle: number
    spectralPeak: number
    index: number
  }
  const part = () =>
    page
      .locator('#bench')
      .evaluate((el) =>
        (el as HTMLCanvasElement & { inspectPart?: (id: string) => Pick }).inspectPart?.('b.phase'),
      )
  await expect.poll(async () => (await part())?.index).toBeGreaterThan(0)
  for (const mode of ['Front', 'Bench view', 'Orbit']) {
    await button(page, 'Camera view').click()
    await page.getByText(mode, { exact: true }).last().click()
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    )
    const before = await part()
    if (!before) throw Error('No camera')
    await page.mouse.move(before.x, before.y)
    await page.mouse.down()
    await page.mouse.move(before.x, before.y - 90, { steps: 5 })
    await page.mouse.up()
    await expect(pass(page)).toBeVisible()
    const after = await part()
    expect(after?.camera).toEqual(before.camera)
    expect(after?.angle).toBeCloseTo(0)
    expect(after?.rms).toBeLessThan(0.005)
    expect(after?.spectralPeak).toBeLessThan(1e-6)
    await button(page, 'Undo').click()
    await expect.poll(async () => (await part())?.rms).toBeGreaterThan(0.5)
  }
  const point = await part()
  if (!point) throw Error('Missing knob')
  await page.mouse.move(point.x, point.y)
  await page.mouse.down()
  await page.mouse.move(point.x + 50, point.y - 60)
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect(page.getByLabel('B Phase exact')).toHaveValue('0')
  await button(page, 'Camera view').click()
  await page.getByText('Rear', { exact: true }).click()
  await expect.poll(async () => (await part())?.camera[2]).toBeLessThan(0)
  const rear = await part()
  if (!rear) throw Error('Missing rear')
  await page.mouse.move(rear.x, rear.y)
  await page.mouse.down()
  await page.mouse.move(rear.x, rear.y - 90)
  await page.mouse.up()
  await expect(page.getByLabel('B Phase exact')).toHaveValue('0')
})

test('all measured labs with Canvas fallback on narrow screens', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Full curriculum matrix')
  await fallback(page)
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('./')
  await expect(page.locator('#scope')).toBeVisible()
  await button(page, 'Controls').click()
  await button(page, 'Display').click()
  await page.getByLabel('Clean precision mode').check()
  await page.evaluate(() => {
    location.hash = 'lab=1'
  })
  const solutions = [
    [
      ['Cursor 1 (s)', 0.5],
      ['Cursor 2 (s)', 1],
    ],
    [['A Peak exact', 0.5]],
    [['A Phase exact', 90]],
    [['A DC offset exact', 0.3]],
    [['B Phase exact', 180]],
    [['B Frequency exact', 442]],
    [['B Phase exact', 270]],
    [
      ['Peak 1 (Hz)', 1125],
      ['Peak 2 (Hz)', 375],
    ],
    [],
    [['Prediction (Hz)', 300]],
    [['Notch (Hz)', 50]],
  ] as const
  for (const [id, fields] of solutions.entries()) {
    await expect(page.getByText(`Lab ${String(id + 1).padStart(2, '0')} / 11`)).toBeVisible()
    await expect(pass(page)).toHaveCount(0)
    for (const [label, n] of fields) await entry(page, label, n)
    if (id === 8) await page.getByLabel('Odd terms').selectOption('10')
    if (id === 9) await button(page, 'Check direct DFT').click()
    await expect(pass(page)).toBeVisible()
    expect(
      await page.locator('.drawerBody').evaluate((n) => n.scrollWidth - n.clientWidth),
    ).toBeLessThanOrEqual(1)
    if (id < 10) await button(page, 'Next').click()
  }
  await button(page, 'Finish').click()
  await expect(page.getByText('11 of 11 completed')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Lab 01 / 11')).toBeVisible()
  await button(page, 'Guided labs').click()
  await expect(page.getByText('11 of 11 completed')).toBeVisible()
  await expect(button(page, 'Enable audio')).toBeVisible()
  await button(page, 'Reset lesson progress').click()
  await page.reload()
  await expect(page.getByText('Lab 01 / 11')).toBeVisible()
  await button(page, 'Guided labs').click()
  await expect(page.getByText('0 of 11 completed')).toBeVisible()
})

test('capture, numeric CSV, saved data and JSON round trip', async ({ page }) => {
  await page.goto('./#lab=5')
  await entry(page, 'B Phase exact', 180)
  await expect(pass(page)).toBeVisible()
  await button(page, 'Capture').click()
  const download = page.waitForEvent('download')
  await button(page, 'CSV').click()
  const data = await (await download).createReadStream()
  let text = ''
  for await (const chunk of data) text += chunk.toString()
  const rows = text.trim().split('\n')
  expect(rows.shift()).toBe('sample_index,time_s,a,b,result')
  expect(rows.length).toBe(8192)
  const samples = rows.slice(0, 4800).map((s) => s.split(',').map(Number))
  expect(
    samples.every(
      ([n, , a, b, r], i) => n === samples[0][0] + i && Math.abs(a + b - r) < 1e-6 && Math.abs(r) < 1e-6,
    ),
  ).toBe(true)
  expect(Math.sqrt(samples.reduce((acc, x) => acc + x[2] ** 2, 0) / 4800)).toBeCloseTo(0.4 / Math.SQRT2, 5)
  await page.getByLabel('Lab notes').fill('Two active generators · <text>')
  await page.getByLabel('Snapshot name').fill('Opposites')
  await button(page, 'Save snapshot').click()
  await expect(button(page, 'Opposites · samples')).toBeVisible()
  const json = page.waitForEvent('download')
  await button(page, 'Download preset · JSON').click()
  const path = await (await json).path()
  await page.goto('./')
  await button(page, 'Notebook').click()
  await button(page, 'Opposites · samples').click()
  await expect(pass(page)).toBeVisible()
  await button(page, 'Notebook').click()
  await expect(page.getByLabel('Lab notes')).toHaveValue('Two active generators · <text>')
  await expect(button(page, 'Visible trace CSV')).toBeVisible()
  await page.getByLabel('Import preset').setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"version":-1}'),
  })
  await expect(page.getByRole('status')).toContainText('Invalid preset')
  await expect(page.getByLabel('Lab notes')).toHaveValue('Two active generators · <text>')
  await expect(button(page, 'Visible trace CSV')).toBeVisible()
  await page.getByLabel('Import preset').setInputFiles(path)
  await expect(page.getByRole('status')).toContainText('Opened preset')
})

test('installed shell survives offline reload, works without audio device', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Offline emulation')
  await fallback(page)
  await page.addInitScript(() => Object.defineProperty(window, 'AudioContext', { value: undefined }))
  await page.goto('./')
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated')
  await context.setOffline(true)
  await page.reload()
  await button(page, 'Enable audio').click()
  await expect(page.getByRole('status')).toContainText('unavailable')
  await button(page, 'Try it').click()
  await entry(page, 'B Phase exact', 180)
  await expect(pass(page)).toBeVisible()
})

test('a returning tab can update a stale shell and reopen the new panels offline', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Service worker upgrade and offline emulation')
  await fallback(page)
  await page.setViewportSize({ width: 320, height: 760 })
  await page.goto('./customise.html')
  await expect(button(page, 'Customise').getByText('Customise')).toBeVisible()
  await button(page, 'Night shift').click()
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated')

  // A normal navigation should revalidate HTML even while the installed copy is stale.
  await page.evaluate(async () => {
    const name = (await caches.keys()).find((key) => key.startsWith('spectralab-'))
    if (!name) throw Error('Missing offline cache')
    const shell = await caches.open(name)
    await shell.put('./maths.html', new Response('Old version', { headers: { 'Content-Type': 'text/html' } }))
  })
  await page.goto('./maths.html')
  await button(page, 'Sine helix').click()
  await button(page, 'Advance 15°').click()

  // A different worker URL triggers a real install in the same scope with the tab still in use.
  await page.evaluate(async () => {
    document.documentElement.dataset.build = 'previous'
    await navigator.serviceWorker.register('./sw.js?upgrade', { scope: './' })
  })
  await expect(button(page, 'Reload')).toBeVisible()
  await expect(page.getByText(/A angle: 15°/)).toBeVisible()
  await context.setOffline(true)
  await button(page, 'Reload').click()
  await expect(page.locator('html')).not.toHaveAttribute('data-build', 'previous')
  await expect(button(page, 'Reset to defaults')).toBeVisible()
  await expect(page.locator('.workspace')).toHaveAttribute('data-room', 'Night shift')
  await page.goto('./stickers.html')
  await expect(page.getByRole('region', { name: 'Case stickers' })).toBeInViewport()
  await expect(page.locator('.portraits canvas')).toHaveCount(9)
  await button(page, 'front sticker: Voyager').click()
  await expect(button(page, 'front sticker: Voyager')).toHaveAttribute('aria-pressed', 'true')
  await page.goto('./learn.html')
  await button(page, 'Spectrum analyser').click()
  await expect(page.locator('aside h2')).toHaveText('Spectrum analyser')
  await page.goto('./analysis.html')
  await expect(page.getByLabel('Workspace', { exact: true })).toHaveValue('Analysis')
  await expect(page.locator('#scope')).toBeVisible()
})
