import { expect, test, type Page } from '@playwright/test'
import { initial, type Patch } from '../../src/state'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const field = (page: Page, name: string) => page.getByLabel(name, { exact: true })
const status = (page: Page) => page.locator('aside').getByText(/^Epoch /)
const preset = (p: Patch) => `./#p=${encodeURIComponent(JSON.stringify(p))}`

async function enter(page: Page, name: string, value: string) {
  await field(page, name).fill(value)
  await field(page, name).press('Enter')
}
async function scopeControls(page: Page) {
  await button(page, 'Controls').click()
  await page.locator('aside').getByRole('button', { name: 'Scope', exact: true }).click()
}
async function file(page: Page, name: string) {
  const download = page.waitForEvent('download')
  await button(page, name).click()
  const bytes: Buffer[] = []
  for await (const chunk of await (await download).createReadStream()) bytes.push(chunk)
  return Buffer.concat(bytes)
}
async function position(page: Page) {
  const text = await status(page).innerText()
  return {
    epoch: Number(text.match(/^Epoch (\d+)/)?.[1]),
    index: Number(text.match(/Sample ([\d,]+)/)?.[1].replaceAll(',', '')),
    trigger: Number(text.match(/at sample ([\d,.]+)/)?.[1].replaceAll(',', '')),
  }
}

test('preset and share link reopen muted in fresh profiles; only Markdown carries notes', async ({
  page,
  browser,
}) => {
  await page.goto('./analysis.html')
  await button(page, 'Pause').click()
  await button(page, 'Controls').click()
  await enter(page, 'A Frequency exact', '594.81')
  await field(page, 'Waveform').selectOption('Chirp')
  await enter(page, 'A Frequency exact', '300')
  await enter(page, 'A End frequency exact', '900')
  await button(page, 'Notebook').click()
  const notes = '測定 · Δφ = π/2 → 90°\n\nA: 300–900 Hz\nB: silêncio 🎛️'
  await field(page, 'Lab notes').fill(notes)
  const json = await file(page, 'Download preset · JSON')
  const markdown = await file(page, 'Export Markdown')
  await button(page, 'Share').click()
  const link = await field(page, 'Experiment link').inputValue()
  expect(markdown.toString()).toBe(`# SpectraLab notebook\n\n${notes}\n\n[Reopen this preset](${link})\n`)
  for (const source of ['json', 'link']) {
    const fresh = await browser.newPage()
    try {
      await fresh.goto(source === 'link' ? link : page.url())
      if (source === 'json') {
        await button(fresh, 'Notebook').click()
        await field(fresh, 'Import preset').setInputFiles({
          name: 'spectralab.json',
          mimeType: 'application/json',
          buffer: json,
        })
        await expect(fresh.getByRole('status')).toContainText('Opened preset')
      }
      await expect(button(fresh, 'Enable audio')).toBeVisible()
      await button(fresh, 'Notebook').click()
      await expect(field(fresh, 'Lab notes')).toHaveValue('')
      const restored = await file(fresh, 'Download preset · JSON')
      expect(JSON.parse(restored.toString())).toEqual(JSON.parse(json.toString()))
      await button(fresh, 'Controls').click()
      await expect(field(fresh, 'A Frequency exact')).toHaveValue('300')
      await expect(field(fresh, 'A End frequency exact')).toHaveValue('900')
      await field(fresh, 'Waveform').selectOption('Sine')
      await expect(field(fresh, 'A Frequency exact')).toHaveValue('594.81')
    } finally {
      await fresh.close()
    }
  }
})

test('Step releases a marked sweep without skipping samples or moving the time cursors', async ({ page }) => {
  await page.goto('./analysis.html')
  await field(page, 'Try a spectrum example').selectOption({ label: 'Sample 750 Hz at 1 kHz' })
  await expect(page.locator('.workspace-readings')).toContainText('#250 · 250 Hz')
  await button(page, 'Inspect').click()
  const panel = page.locator('aside')
  const mark = button(page, 'Mark one period')
  let last = 1000
  for (const pinned of [false, true]) {
    if (pinned) await panel.getByRole('button', { name: 'Run', exact: true }).click()
    await expect.poll(async () => (await position(page)).index).toBeGreaterThan(last)
    if (!pinned) await panel.getByRole('button', { name: 'Pause', exact: true }).click()
    await mark.click()
    await expect(panel).toContainText('Δt 4 ms · 1/Δt 250 Hz')
    await expect(status(page)).toContainText(pinned ? 'Marked trace' : 'Paused preview')
    if (pinned) await expect(panel).toContainText('The trigger can jump to a newer crossing')
    const start = await position(page)
    for (let i = 1; i <= 6; i++) {
      await button(page, 'Step one sample').click()
      await expect.poll(async () => (await position(page)).index).toBe(start.index + i)
      const { index, trigger, epoch } = await position(page)
      expect(epoch).toBe(start.epoch)
      // The 20-sample sweep needs post-trigger data. Rising edges are four samples apart.
      expect(index - trigger).toBeGreaterThanOrEqual(17)
      expect(index - trigger).toBeLessThanOrEqual(20)
      expect((trigger - start.trigger) % 4).toBe(0)
      if (i === 1 && !pinned) expect(trigger - start.trigger).toBeLessThanOrEqual(4)
      if (i === 1 && pinned) await expect(page.getByRole('status')).toContainText('Marked trace released')
      await expect(status(page)).toContainText('Paused preview')
      await expect(field(page, 'Cursor 1 (s)')).toHaveValue('1 ms')
      await expect(field(page, 'Cursor 2 (s)')).toHaveValue('5 ms')
      await expect(panel).toContainText('Δt 4 ms · 1/Δt 250 Hz')
      last = index
    }
  }
})

test('Lab 06 measures slow beats after restart', async ({ page }) => {
  await page.goto('./#lab=6')
  await button(page, 'Restart').click()
  await button(page, 'Analysis').click()
  const note = page.locator('.signal-note')
  const reading = page.locator('aside .observation')
  await expect(note).toContainText('Live signal · A+B')
  await expect(field(page, 'B Frequency exact')).toHaveValue('445')
  await expect(reading).toContainText('Peak spacing: 0.2 s (measured)')
  for (const [hz, text] of [
    ['439', 'Peak spacing: 1 s (measured)'],
    ['440', 'No beats. Both generators have the same frequency.'],
    ['441', 'Peak spacing: 1 s (measured)'],
    ['441.5', 'Peak spacing: 0.667 s (measured)'],
    ['440.1', 'Predicted spacing: 10 s · 0.1 Hz'],
    ['440', 'No beats. Both generators have the same frequency.'],
  ]) {
    await enter(page, 'B Frequency exact', hz)
    await expect(reading).toContainText(text)
    if (hz === '440.1') await expect(reading).toContainText(/No measurement.*3 s/)
  }
})

test('Lab 06 keeps the last capture separate from paused edits and named snapshots', async ({ page }) => {
  await page.goto('./#lab=6')
  await button(page, 'Analysis').click()
  const note = page.locator('.signal-note')
  const reading = page.locator('aside .observation')
  await button(page, 'Pause').click()
  await enter(page, 'B Frequency exact', '440')
  await expect(reading).toContainText('No beats.')
  await button(page, 'Capture').click()
  await expect(note).toContainText('Captured trace · A+B')
  await expect(page.locator('aside')).toContainText('Saved in this browser across lab changes and reloads')
  const original = await file(page, 'Metadata')
  expect(JSON.parse(original.toString())).toMatchObject({
    count: 144000,
    sampleRate: 48000,
    visibleTrace: { count: 144002 },
    preset: { b: { hz: 440 } },
  })
  const audio = await file(page, 'WAV')
  await field(page, 'Snapshot name').fill('Unison')
  await button(page, 'Save snapshot').click()
  const saved = button(page, 'Unison · samples')
  await expect(saved).toBeVisible()
  await button(page, 'Back to lab').click()
  await enter(page, 'B Frequency exact', '445')
  await expect(reading).toContainText('Peak spacing: 0.2 s (measured)')
  await expect(note).toContainText('Paused preview · A+B')
  await field(page, 'Expanded screens').selectOption('spectrum')
  await expect(note).toContainText('Paused preview · A+B')
  await button(page, 'Inspect').click()
  await expect(status(page)).toContainText('Paused preview')
  await button(page, 'Notebook').click()
  await expect(page.locator('aside')).toContainText('Previous capture')
  expect((await file(page, 'Metadata')).equals(original)).toBe(true)
  expect((await file(page, 'WAV')).equals(audio)).toBe(true)
  await button(page, 'Capture & pause').click()
  await expect(note).toContainText('Captured trace')
  expect(JSON.parse((await file(page, 'Metadata')).toString()).preset.b.hz).toBe(445)
  await button(page, 'Step').click()
  await expect(page.getByRole('status')).toContainText('Captured trace released')
  await expect(note).toContainText('Paused preview · A+B')
  await expect(button(page, 'Metadata')).toBeVisible()
  await button(page, 'Run').click()
  await expect(note).toContainText('Live signal · A+B')
  await button(page, 'Guided labs').click()
  await page.locator('.lab-item').filter({ hasText: 'Aliasing' }).click()
  await expect(page.locator('aside')).toContainText('1,000 samples')
  await button(page, 'Notebook').click()
  await expect(saved).toBeVisible()
  await expect(button(page, 'Recover last capture')).toBeVisible()
  await expect(button(page, 'Metadata')).toHaveCount(0)
  await page.reload()
  await expect(reading).toContainText('Peak spacing: 0.2 s (measured)')
  await button(page, 'Pause').click()
  await button(page, 'Notebook').click()
  await button(page, 'Recover last capture').click()
  expect(JSON.parse((await file(page, 'Metadata')).toString()).preset.b.hz).toBe(445)
  await saved.click()
  await button(page, 'Pause').click()
  await button(page, 'Notebook').click()
  expect((await file(page, 'Metadata')).equals(original)).toBe(true)
  expect((await file(page, 'WAV')).equals(audio)).toBe(true)
})

test('Notebook recovers the last recording across labs and reloads without replacing the experiment', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  // An explicit #lab= link restarts that preset on reload. Use the normal autosave route.
  await page.goto('./')
  await button(page, 'Guided labs').click()
  await page.locator('.lab-item').filter({ hasText: 'Beats' }).click()
  const panel = page.locator('aside')
  const recover = button(page, 'Recover last capture')
  await button(page, 'Pause').click()
  await enter(page, 'B Frequency exact', '442')
  await expect(panel).toContainText('Measured successfully')
  await button(page, 'Capture').click()
  await expect(panel).toContainText('Saved in this browser')
  const meta = await file(page, 'Metadata')
  const audio = await file(page, 'WAV')
  expect(JSON.parse(meta.toString())).toMatchObject({
    count: 144000,
    sampleRate: 48000,
    visibleTrace: { count: 144002 },
    preset: { b: { hz: 442 } },
  })
  // No named snapshot. Follow the review into the XY lesson.
  await button(page, 'Back to lab').click()
  // Reproduce a reload that interrupts the new autosave before its transaction opens.
  // The previous lab and the separate recording have already reached IndexedDB.
  await page.evaluate(() => {
    const open = indexedDB.open.bind(indexedDB)
    indexedDB.open = (name, version) => {
      const request = open(name, version)
      if (name === 'spectralab-v1')
        request.addEventListener('success', (event) => {
          event.stopImmediatePropagation()
          request.result.close()
        })
      return request
    }
  })
  await button(page, 'Next').click()
  await expect(panel).toContainText('Lab 07 / 11')
  await page.reload()
  await expect(panel).toContainText('Lab 07 / 11')
  await button(page, 'Pause').click()
  await enter(page, 'B Phase exact', '60')
  await expect(panel).toContainText('Radius error: 0.2929')
  const signal = () => page.locator('#scope').evaluate((el: HTMLCanvasElement) => el.toDataURL())
  const ellipse = await signal()
  await button(page, 'Notebook').click()
  await expect(panel).toContainText('Last capture · Lab 06 · Beats')
  await expect(panel).toContainText('144,000 samples at 48,000 Hz · 144,002 visible points')
  await field(page, 'Lab notes').fill('Lab 07: ellipse at 60°')
  await field(page, 'Snapshot name').fill('Ellipse')
  await button(page, 'Save snapshot').click()
  await expect(button(page, 'Ellipse')).toBeVisible()
  await recover.click()
  await expect(field(page, 'Lab notes')).toHaveValue('Lab 07: ellipse at 60°')
  expect((await signal()) === ellipse).toBe(true)
  expect((await file(page, 'Metadata')).equals(meta)).toBe(true)
  expect((await file(page, 'WAV')).equals(audio)).toBe(true)
  await button(page, 'Back to lab').click()
  await expect(field(page, 'B Phase exact')).toHaveValue('60')
  await button(page, 'Guided labs').click()
  await expect(panel).toContainText('1 of 11 completed')
  // Notes and settings are debounced independently of the recording.
  const autosave = () =>
    page.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const db = indexedDB.open('spectralab-v1')
          db.onerror = () => reject(db.error)
          db.onsuccess = () => {
            const saved = db.result.transaction('sessions').objectStore('sessions').get('Autosave')
            saved.onerror = () => reject(saved.error)
            saved.onsuccess = () => resolve(saved.result?.notes)
            db.result.close()
          }
        }),
    )
  await expect.poll(autosave).toBe('Lab 07: ellipse at 60°')
  await page.reload()
  await expect(panel).toContainText('Lab 07 / 11')
  await button(page, 'Pause').click()
  await expect(field(page, 'B Phase exact')).toHaveValue('60')
  await expect(panel).toContainText('Radius error: 0.2929')
  const reloaded = await signal()
  await button(page, 'Notebook').click()
  await recover.click()
  expect((await signal()) === reloaded).toBe(true)
  expect((await file(page, 'Metadata')).equals(meta)).toBe(true)
  expect((await file(page, 'WAV')).equals(audio)).toBe(true)
  await field(page, 'Snapshot name').fill('Last capture')
  await button(page, 'Save snapshot').click()
  const saved = button(page, 'Last capture · samples')
  await expect(saved).toBeVisible()
  await button(page, 'Clear last capture').click()
  await expect(panel).not.toContainText('Last capture · Lab 06')
  await expect(button(page, 'WAV')).toHaveCount(0)
  await page.reload()
  await expect(panel).toContainText('Lab 07 / 11')
  await button(page, 'Pause').click()
  await button(page, 'Notebook').click()
  await expect(saved).toBeVisible()
  await expect(recover).toHaveCount(0)
  await saved.click()
  await button(page, 'Pause').click()
  await button(page, 'Notebook').click()
  expect((await file(page, 'WAV')).equals(audio)).toBe(true)
  expect((await file(page, 'Metadata')).equals(meta)).toBe(true)
})

test('a capture in flight survives Restart in memory when browser storage is blocked', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined }))
  await page.goto('./#lab=10')
  const panel = page.locator('aside')
  await expect(panel).toContainText('1,000 samples')
  // Both actions happen in the same turn, before the worker can reply.
  await button(page, 'Restart').evaluate((restart) => {
    document.querySelector<HTMLButtonElement>('button[aria-label="Capture"]')?.click()
    if (restart instanceof HTMLButtonElement) restart.click()
  })
  await expect(panel).toContainText('1,000 samples')
  await button(page, 'Notebook').click()
  await expect(panel).toContainText('Available in this tab only')
  await button(page, 'Recover last capture').click()
  await expect(panel).toContainText('1,000 contiguous samples')
  const meta = JSON.parse((await file(page, 'Metadata')).toString())
  expect(meta).toMatchObject({ count: 1000, sampleRate: 1000, preset: { a: { hz: 700 } } })
  await expect(panel).not.toContainText('Saved in this browser')
  await page.reload()
  await expect(panel).toContainText('1,000 samples')
  await button(page, 'Notebook').click()
  await expect(panel).not.toContainText('Last capture')
  await expect(button(page, 'WAV')).toHaveCount(0)
})

test('a delayed capture after Skip cannot overwrite a newer recording from another tab', async ({
  page,
  context,
}) => {
  // Hold just the worker reply. Acquisition and both IndexedDB transactions are real.
  await page.addInitScript(() => {
    window.Worker = class extends Worker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options)
        this.addEventListener('message', (e) => {
          if (e.data.kind !== 'capture') return
          e.stopImmediatePropagation()
          window.addEventListener('release-capture', () => this.onmessage?.(e), { once: true })
          document.body.dataset.pending = 'yes'
        })
      }
    }
  })
  await page.goto('./#lab=10')
  await expect(page.locator('aside')).toContainText('1,000 samples')
  await button(page, 'Capture').click()
  await button(page, 'Skip').click()
  await expect(page.locator('aside')).toContainText('Lab 11 / 11')
  await expect(page.locator('body')).toHaveAttribute('data-pending', 'yes')
  const other = await context.newPage()
  await other.goto('./#lab=2')
  await expect(other.locator('aside')).toContainText('0.5 p-p')
  await button(other, 'Capture').click()
  await expect(other.locator('aside')).toContainText('Saved in this browser')
  const latest = await file(other, 'Metadata')
  await page.bringToFront()
  await page.evaluate(() => window.dispatchEvent(new Event('release-capture')))
  await expect(page.locator('aside')).toContainText('Lab 11 / 11')
  await button(page, 'Notebook').click()
  await expect(page.locator('aside')).toContainText('Last capture · Lab 10')
  await expect(page.locator('aside')).toContainText('A newer capture is saved in another tab')
  await expect(button(page, 'Metadata')).toHaveCount(0)
  await button(page, 'Recover last capture').click()
  await expect(page.locator('aside')).toContainText('1,000 contiguous samples')
  await other.bringToFront()
  await other.reload()
  await expect(other.locator('aside')).toContainText('Lab 02 / 11')
  await button(other, 'Notebook').click()
  await expect(other.locator('aside')).toContainText('Last capture · Lab 02')
  await button(other, 'Recover last capture').click()
  expect((await file(other, 'Metadata')).equals(latest)).toBe(true)
})

for (const locale of ['en-AU', 'pt-BR']) {
  test.describe(`Sample counts in ${locale}`, () => {
    test.use({ locale })
    test('Notebook and Inspect group thousands consistently across single steps', async ({ page }) => {
      await page.goto('./#lab=6')
      await button(page, 'Analysis').click()
      await expect(page.locator('.signal-note')).toContainText('Live signal · A+B')
      await button(page, 'Capture').click()
      const panel = page.locator('aside')
      await expect(panel).toContainText('144,000 contiguous samples · 48,000 Hz')
      await expect(panel).toContainText('144,002 points')
      await button(page, 'Leave lab').click()
      await expect(panel).toContainText('144,000 contiguous samples')
      await field(page, 'Try a spectrum example').selectOption({ label: 'Sample 750 Hz at 1 kHz' })
      await expect(page.locator('.workspace-readings')).toContainText('#250 · 250 Hz')
      await expect(panel).toContainText('144,000 contiguous samples · 48,000 Hz')
      await button(page, 'Inspect').click()
      await expect(status(page)).toContainText('Sample 1,000 · Paused preview')
      await expect(panel).toContainText('1,000 samples')
      await expect(panel).toContainText('Nyquist')
      await button(page, 'Mark one period').click()
      await expect(panel).toContainText('Δt 4 ms · 1/Δt 250 Hz')
      for (const sample of ['1,001', '1,002']) {
        await button(page, 'Step one sample').click()
        await expect(status(page)).toContainText(`Sample ${sample} ·`)
      }
      // With no trigger, the 20 ms view ends two samples before the clock.
      await scopeControls(page)
      await enter(page, 'Trigger level exact', '2')
      await button(page, 'Inspect').click()
      await expect(status(page)).toContainText('Untriggered')
      await enter(page, 'Cursor 1 (s)', '19ms')
      await page.getByText('Sample magnifier', { exact: true }).click()
      await expect(panel.getByText(/^Sample 999 ·/)).toBeVisible()
      await enter(page, 'Cursor 1 (s)', '20ms')
      await expect(panel.getByText(/^Sample 1,000 ·/)).toBeVisible()
    })
  })
}

test('Inspect and the meter agree on solo B and mark a slow visible period', async ({ page }) => {
  const p = initial()
  p.mix = 'B'
  p.b.enabled = true
  p.b.hz = 2
  p.trigger = 'b'
  p.time = 0.1
  await page.goto(preset(p))
  await button(page, 'Pause').click()
  await page.keyboard.press('v')
  const check = async () => {
    await button(page, 'Inspect').click()
    await expect(page.locator('aside')).toContainText('B · 48 kHz · last 1 s')
    await expect(page.locator('.meter')).toContainText('B · 48 kHz')
    await expect(page.locator('.meter')).toContainText('0.283 u')
    await expect(page.locator('.metrics')).toContainText('RMS0.28284')
    await expect(page.locator('.metrics')).toContainText('Crossings (Hz)2')
    await expect(page.locator('.metrics')).toContainText('Mean interval500 ms')
    await expect(button(page, 'Mark one period')).toBeDisabled()
  }
  await check()
  await button(page, 'Controls').click()
  await enter(page, 'A Frequency exact', '2')
  await check()
  await button(page, 'Controls').click()
  await button(page, 'B').click()
  await enter(page, 'B Frequency exact', '1')
  await page.locator('aside').getByRole('button', { name: 'Scope', exact: true }).click()
  await field(page, 'Time / div').selectOption('1')
  await button(page, 'Inspect').click()
  await expect(page.locator('.metrics')).toContainText('Crossings (Hz)1')
  await expect(page.locator('.meter')).toContainText('10 s')
  await button(page, 'Mark one period').click()
  await expect(page.locator('aside')).toContainText('Δt 1 s · 1/Δt 1 Hz · Δy 0 u (interpolated)')
})

test('Inspect reports noise and sweep intervals without treating them as a period', async ({ page }) => {
  const p = initial()
  p.time = 0.001
  p.a.shape = 'White noise'
  await page.goto(preset(p))
  await button(page, 'Pause').click()
  await button(page, 'Inspect').click()
  const panel = page.locator('aside')
  const checkInterval = async () => {
    await expect(panel.locator('.metrics')).toContainText(/Crossings \(Hz\)\d/)
    await expect(panel.locator('.metrics')).toContainText(/Mean interval\d/)
    await expect(panel.locator('.metrics')).not.toContainText('Period')
    await expect(panel).toContainText('No stable period detected')
    await expect(panel).not.toContainText('Multi-cycle estimate')
    await expect(button(page, 'Mark one period')).toBeDisabled()
  }
  await checkInterval()
  await enter(page, 'Cursor 2 (s)', '1ms')
  await expect(panel).toContainText('Δt 1 ms · 1/Δt 1 kHz')
  await button(page, 'Controls').click()
  await field(page, 'Waveform').selectOption('Chirp')
  await enter(page, 'A Frequency exact', '15k')
  await enter(page, 'A End frequency exact', '20k')
  await enter(page, 'A Duration exact', '0.1')
  await button(page, 'Inspect').click()
  await checkInterval()
})

test('Inspect separates the crossing rate from the full period of a mixed waveform', async ({ page }) => {
  const p = initial()
  p.mix = 'A+B'
  p.a.hz = 1000
  p.b = { ...p.a, hz: 500, peak: 0.08 }
  p.time = 0.001
  await page.goto(preset(p))
  await button(page, 'Inspect').click()
  const panel = page.locator('aside')
  const mark = button(page, 'Mark one period')
  await expect(mark).toBeEnabled()
  await mark.click()
  await expect(panel.locator('.metrics')).toContainText('Crossings (Hz)1000')
  await expect(panel.locator('.metrics')).toContainText('Period2 ms')
  await expect(panel).toContainText('N/Δt ≈ 500 Hz')
  await expect(panel).toContainText('49 cycles in 98 ms · 96 samples/cycle')
  await expect(panel).toContainText('2 rising crossings per cycle')
  await expect(panel).toContainText('Δt 2 ms · 1/Δt 500 Hz · Δy 0 u')
  await button(page, 'Controls').click()
  await field(page, 'Combine').selectOption('A')
  await button(page, 'Inspect').click()
  await mark.click()
  await expect(panel.locator('.metrics')).toContainText('Period1 ms')
  await expect(panel).toContainText('N/Δt ≈ 1000 Hz')
  await expect(panel).toContainText('Δt 1 ms · 1/Δt 1 kHz')
  await expect(panel).not.toContainText('2 rising crossings per cycle')
})

test('Inspect explains sample-limited step edges without changing the measured cursor gap', async ({
  page,
}) => {
  const p = initial()
  p.ideal = true
  p.time = 0.0001
  Object.assign(p.a, { shape: 'Square', hz: 4100, peak: 0.72 })
  await page.goto(preset(p))
  await button(page, 'Inspect').click()
  const panel = page.locator('aside')
  const mark = button(page, 'Mark one period')
  await expect(mark).toBeEnabled()
  await mark.click()
  await expect(panel.locator('.metrics')).toContainText(/Period243\.90\d µs/)
  await expect(panel).toContainText(/N\/Δt ≈ (4099\.99|4100(\.01)?) Hz/)
  await expect(panel).toContainText('(fitted) · 11.71 samples/cycle')
  await expect(panel).toContainText('Step edges can fall anywhere between samples (20.833 µs apart)')
  await expect(panel).toContainText('Δt 250 µs · 1/Δt 4 kHz')
  await button(page, 'Controls').click()
  await field(page, 'Waveform').selectOption('Pulse')
  await enter(page, 'A Duty exact', '25')
  await enter(page, 'A Frequency exact', '1234')
  await button(page, 'Inspect').click()
  await expect(panel).toContainText('Need two matching crossings on screen')
  await expect(mark).toBeDisabled()
  await scopeControls(page)
  await field(page, 'Time / div').selectOption('0.0002')
  await button(page, 'Inspect').click()
  await expect(mark).toBeEnabled()
  await mark.click()
  await expect(panel).toContainText(/N\/Δt ≈ (1233\.99|1234(\.01)?) Hz/)
  await expect(panel).toContainText('Step edges can fall anywhere between samples')
  await button(page, 'Controls').click()
  await button(page, 'A').click()
  await field(page, 'Ideal sampled').uncheck()
  await button(page, 'Inspect').click()
  await expect(mark).toBeEnabled()
  await expect(panel).not.toContainText('Step edges')
  await expect(panel).not.toContainText('(fitted)')
})

test('sparse cycles warn about interpolation and keep N/Δt separate from the actual cursor gap', async ({
  page,
}) => {
  const p = initial()
  p.time = 0.001
  p.a.hz = 20000
  await page.goto(preset(p))
  await button(page, 'Inspect').click()
  await button(page, 'Mark one period').click()
  const panel = page.locator('aside')
  await expect(panel).toContainText('Only 2.4 samples/cycle')
  await expect(panel).toContainText('Interpolation can bias a single cycle')
  await expect(panel).toContainText(/Multi-cycle estimate · N\/Δt ≈ (1999[89]|2000[01])(\.\d+)? Hz/)
  await expect(panel).toContainText(/Δt 51\.33\d µs · 1\/Δt 19\.48 kHz/)
  await enter(page, 'Cursor 1 (s)', '0')
  await enter(page, 'Cursor 2 (s)', '40us')
  await expect(panel).toContainText('Δt 40 µs · 1/Δt 25 kHz')
  await expect(panel).toContainText(/N\/Δt ≈ (1999|2000)/)
  await button(page, 'Controls').click()
  await enter(page, 'A Frequency exact', '750')
  await button(page, 'Inspect').click()
  await button(page, 'Mark one period').click()
  await expect(panel).toContainText('64 samples/cycle')
  await expect(panel).toContainText('1/Δt 750 Hz')
  await expect(panel).toContainText('N/Δt ≈ 750 Hz')
  await expect(panel).not.toContainText('Interpolation can bias')
  await button(page, 'Controls').click()
  await button(page, 'FFT').click()
  await field(page, 'Teaching sampler').selectOption('2000')
  await button(page, 'Inspect').click()
  await expect(panel).toContainText('(fitted) · 2.67 samples/cycle')
  await expect(panel).toContainText(/N\/Δt ≈ (749\.9\d|750(\.0\d)?) Hz/)
  await expect(panel).toContainText('Only 2.67 samples/cycle')
  await expect(button(page, 'Mark one period')).toBeEnabled()
})

test('Normal holds the previous edge through a gain change and Single waits for a new crossing', async ({
  page,
}) => {
  const p = initial()
  p.mode = 'Normal'
  p.a.hz = 100
  await page.goto(preset(p))
  await button(page, 'Inspect').click()
  await expect(status(page)).toContainText('Triggered')
  await scopeControls(page)
  await enter(page, 'Holdoff (s)', '100ms')
  await expect(field(page, 'Holdoff (s)')).toHaveValue('0.1')
  await enter(page, 'Trigger level exact', '2')
  await button(page, 'Inspect').click()
  await expect(status(page)).toContainText('Waiting · held trace')
  const held = await position(page)
  await scopeControls(page)
  await field(page, 'Units / div').selectOption('0.5')
  await button(page, 'Pause').click()
  await button(page, 'Inspect').click()
  await expect(status(page)).toContainText('Waiting · held trace')
  expect((await position(page)).trigger).toBe(held.trigger)
  await scopeControls(page)
  await field(page, 'Mode').selectOption('Single')
  await enter(page, 'Trigger level exact', '0')
  await button(page, 'Inspect').click()
  await expect(status(page)).toContainText('Waiting · held trace')
  const armed = await position(page)
  await page.locator('.transport .run').click()
  await expect(status(page)).toContainText('Triggered')
  await expect(page.locator('.transport .run')).toHaveAccessibleName('Run')
  const stopped = await position(page)
  expect(stopped.trigger).toBe(Math.ceil(armed.index / 480) * 480)
  expect(stopped.index - stopped.trigger).toBeGreaterThanOrEqual(182)
  expect(stopped.index - stopped.trigger).toBeLessThanOrEqual(183)
  await button(page, 'Capture').click()
  const meta = JSON.parse((await file(page, 'Metadata')).toString())
  expect(meta.firstSample + meta.count).toBe(stopped.index)
  expect(meta.visibleTrace.trigger.sample).toBeCloseTo(stopped.trigger, 5)
  await button(page, 'Controls').click()
  await button(page, 'A').click()
  await enter(page, 'A Frequency exact', '87')
  await button(page, 'Inspect').click()
  await expect(status(page)).toContainText('Waiting · untriggered preview')
})

test('enabling the audio clock cannot rearm an in-flight Single sweep', async ({ page }) => {
  // Freeze only the worker's wall clock. The actual AudioWorklet takes over
  // with four buffers, enough to complete the first sweep during activation.
  await page.route(/\/(?:src\/worker\.ts|assets\/worker-[^/]+\.js)(?:\?.*)?$/, async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, body: `performance.now = () => 0;\n${await response.text()}` })
  })
  const p = initial()
  p.mode = 'Single'
  p.a.hz = 100
  await page.goto(preset(p))
  await button(page, 'Inspect').click()
  await expect(status(page)).toContainText('Waiting · untriggered preview')
  const armed = await position(page)
  await button(page, 'Enable audio').click()
  await expect(page.locator('.transport .run')).toHaveAccessibleName('Run')
  await button(page, 'Mute audio').click()
  await button(page, 'Capture').click()
  const meta = JSON.parse((await file(page, 'Metadata')).toString())
  const first = Math.ceil(armed.index / 480) * 480
  expect(meta.visibleTrace.trigger.sample).toBeCloseTo(first, 5)
  expect(meta.firstSample + meta.count - first).toBeLessThanOrEqual(183)
})

test('period marks, trace CSV and raw analysis downloads refer to the same frozen experiment', async ({
  page,
}) => {
  const p = initial()
  p.a.hz = 5530.62
  p.a.peak = 0.72
  p.time = 0.0001
  await page.goto(preset(p))
  await button(page, 'Inspect').click()
  await button(page, 'Mark one period').click()
  await expect(page.locator('.transport .run')).toHaveAccessibleName('Run')
  const panel = page.locator('aside')
  await expect(panel.locator('.metrics')).toContainText(/Period18\d(\.\d{1,3})? µs/)
  await expect(panel).toContainText(/Δt 18\d(?:\.\d{1,3})? µs · 1\/Δt 5\.\d+ kHz · Δy 0 u \(interpolated\)/)
  await expect(panel).toContainText('Nearest samples:')
  const cursor = field(page, 'Cursor 1 (s)')
  await expect(cursor).toHaveValue(/^\d+(\.\d{1,3})? µs$/)
  await cursor.focus()
  await cursor.blur()
  await expect(panel).toContainText('Δy 0 u (interpolated)')
  await page.getByText('Sample magnifier', { exact: true }).click()
  const sample = panel.getByText(/^Sample [\d,]+ ·/)
  await expect(sample).toBeVisible()
  const point = (await sample.innerText()).replaceAll(',', '').match(/^Sample (\d+) · ([-\d.]+) u/)
  const stopped = await position(page)
  await button(page, 'Capture').click()
  const meta = JSON.parse((await file(page, 'Metadata')).toString())
  const trace = (await file(page, 'Visible trace CSV'))
    .toString()
    .trim()
    .split('\n')
    .slice(1)
    .map((row) => row.split(',').map(Number))
  const t = meta.visibleTrace
  expect(trace).toHaveLength(50)
  expect(trace[0][0]).toBe(t.firstSample)
  expect(meta.displayRange[0]).toBeCloseTo(t.firstSample + t.offset, 6)
  expect(t.trigger.sample).toBeCloseTo(stopped.trigger, 3)
  const at = t.trigger.sample - trace[0][0]
  const i = Math.floor(at)
  expect(trace[i][4] + (at - i) * (trace[i + 1][4] - trace[i][4])).toBeCloseTo(0, 7)
  expect(trace[Number(point?.[1]) - t.firstSample][4]).toBeCloseTo(Number(point?.[2]), 5)
  expect(meta.measurementRange).toEqual([stopped.index - 4800, stopped.index])
  expect(meta.fftRange).toEqual([stopped.index - 8192, stopped.index])
  const rows = (await file(page, 'CSV')).toString().trim().split('\n').slice(1)
  expect(rows).toHaveLength(8192)
  const wav = await file(page, 'WAV')
  expect(wav.readUInt32LE(24)).toBe(meta.sampleRate)
  expect(wav.readUInt32LE(44)).toBe(rows.length)
  expect(rows.every((row, j) => wav.readFloatLE(56 + j * 4) === Number(row.split(',')[4]))).toBe(true)
  for (const screen of ['scope', 'spectrum']) {
    const png = await file(page, `${screen} PNG`)
    expect(png.toString('hex', 0, 8)).toBe('89504e470d0a1a0a')
    expect(png.readUInt32BE(16)).toBe(screen === 'scope' ? 1072 : 600)
  }
})
