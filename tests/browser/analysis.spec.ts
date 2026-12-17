import { expect, test, type Page } from '@playwright/test'
import { initial } from '../../src/state'

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
async function enter(p: Page, name: string, text: string) {
  const field = p.getByLabel(name, { exact: true })
  await field.fill(text)
  await field.press('Enter')
}

test('leaving Chirp restores the exact sine, generator readout and estimated tone', async ({ page }) => {
  await page.goto('./analysis.html')
  await button(page, 'Pause').click()
  await button(page, 'Controls').click()
  const waveform = page.getByLabel('Waveform', { exact: true })
  const readings = page.locator('.workspace-readings')
  for (const hz of [440, 594.81]) {
    await enter(page, 'A Frequency exact', String(hz))
    await expect(readings).toContainText(`Generator A · ${hz} Hz`)
    await waveform.selectOption('Chirp')
    await expect(page.getByLabel('A Frequency exact')).toHaveValue('220')
    await expect(page.getByLabel('A End frequency exact')).toHaveValue('880')
    await expect(readings).toContainText('Generator A · Chirp')
    await waveform.selectOption('Sine')
    await expect(readings).toContainText('Estimated tone ·')
    const text = await readings.innerText()
    expect.soft(await page.getByLabel('A Frequency exact').inputValue()).toBe(String(hz))
    expect.soft(text).toContain(`Generator A · ${hz} Hz`)
    const tone = Number(text.match(/Estimated tone · ([\d.]+) Hz/)?.[1])
    expect.soft(Math.abs(tone - hz)).toBeLessThan(1)
  }
})

test('Chirp endpoints and fixed tones follow their own channel through undo and redo', async ({ page }) => {
  await page.goto('./analysis.html')
  await button(page, 'Pause').click()
  await button(page, 'Controls').click()
  await button(page, 'B').click()
  await enter(page, 'B Frequency exact', '1000')
  const shape = page.getByLabel('Waveform', { exact: true })
  for (const [ch, tone, start, end] of [
    ['A', '440', '300', '900'],
    ['B', '1000', '350', '1200'],
  ]) {
    await button(page, ch).click()
    const frequency = page.getByLabel(`${ch} Frequency exact`)
    const endpoint = page.getByLabel(`${ch} End frequency exact`)
    await expect(frequency).toHaveValue(tone)
    await shape.selectOption('Chirp')
    await expect(frequency).toHaveValue('220')
    await button(page, 'Undo').click()
    await expect(shape).toHaveValue('Sine')
    await expect(frequency).toHaveValue(tone)
    await button(page, 'Redo').click()
    await expect(shape).toHaveValue('Chirp')
    await enter(page, `${ch} Frequency exact`, start)
    await enter(page, `${ch} End frequency exact`, end)
    await shape.selectOption('Sine')
    await expect(frequency).toHaveValue(tone)
    await button(page, 'Undo').click()
    await expect(shape).toHaveValue('Chirp')
    await expect(frequency).toHaveValue(start)
    await expect(endpoint).toHaveValue(end)
    await button(page, 'Redo').click()
    await expect(shape).toHaveValue('Sine')
    await expect(frequency).toHaveValue(tone)
    await shape.selectOption('Chirp')
    await expect(frequency).toHaveValue(start)
    await expect(endpoint).toHaveValue(end)
    await shape.selectOption('Sine')
  }
  await button(page, 'A').click()
  await expect(page.getByLabel('A Frequency exact')).toHaveValue('440')
  await shape.selectOption('Chirp')
  await expect(page.getByLabel('A Frequency exact')).toHaveValue('300')
  await expect(page.getByLabel('A End frequency exact')).toHaveValue('900')
})

test('a legacy Chirp preset keeps its endpoints and a new fixed tone through save and reload', async ({
  page,
}) => {
  const legacy = initial()
  Object.assign(legacy.a, { shape: 'Chirp', hz: 315.5, endHz: 1520, seconds: 3 })
  await page.goto('./analysis.html')
  await button(page, 'Notebook').click()
  await page.getByLabel('Import preset').setInputFiles({
    name: 'chirp-v106.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(legacy)),
  })
  await expect(page.getByRole('status')).toContainText('Opened preset')
  await button(page, 'Controls').click()
  const shape = page.getByLabel('Waveform', { exact: true })
  const checkChirp = async () => {
    await expect(shape).toHaveValue('Chirp')
    await expect(page.getByLabel('A Frequency exact')).toHaveValue('315.5')
    await expect(page.getByLabel('A End frequency exact')).toHaveValue('1520')
    await expect(page.getByLabel('A Duration exact')).toHaveValue('3')
  }
  await checkChirp()
  await shape.selectOption('Sine')
  await enter(page, 'A Frequency exact', '594.81')
  await shape.selectOption('Chirp')
  await checkChirp()
  await button(page, 'Notebook').click()
  await page.getByLabel('Snapshot name').fill('Sweep')
  await button(page, 'Save snapshot').click()
  await expect(button(page, 'Sweep')).toBeVisible()
  await page.reload()
  await button(page, 'Notebook').click()
  await button(page, 'Sweep').click()
  await button(page, 'Controls').click()
  await checkChirp()
  await shape.selectOption('Cosine')
  await expect(page.getByLabel('A Frequency exact')).toHaveValue('594.81')
})

test('frequency entry retains the last valid reading and accepts both exact limits', async ({ page }) => {
  await page.goto('./analysis.html')
  await button(page, 'Pause').click()
  await button(page, 'Controls').click()
  const alert = page.getByRole('alert')
  const field = page.getByLabel('A Frequency exact')
  const readings = page.locator('.workspace-readings')
  for (const [valid, invalid] of [
    ['750', '-5'],
    ['0.1', '0.099'],
    ['20000', '20001'],
  ]) {
    await enter(page, 'A Frequency exact', valid)
    await expect(alert).toHaveCount(0)
    await expect(readings).toContainText(`Generator A · ${valid} Hz`)
    if (valid === '0.1') {
      await expect(readings).toContainText('#1 · 5.859375 Hz')
      await expect(readings).toContainText('0.1 Hz is below the 5.859375 Hz bin spacing')
      await expect(readings).not.toContainText('Estimated tone')
      const panel = page.locator('aside')
      await panel.getByRole('button', { name: 'Scope', exact: true }).click()
      await page.getByLabel('Time / div', { exact: true }).selectOption('1')
      await button(page, 'Inspect').click()
      await expect(panel).toContainText('last 10 s')
      await expect(panel).toContainText('The scope is already showing its longest interval')
      await expect(panel).toContainText('170.667 ms FFT covers less than one cycle')
      await expect(panel).toContainText('strongest bin cannot reliably estimate this tone')
      await button(page, 'Controls').click()
      await button(page, 'Undo').click()
      await button(page, 'A').click()
    } else {
      await expect(readings).not.toContainText('below the 5.859375 Hz bin spacing')
      await expect(readings).toContainText(`Estimated tone · ${valid === '750' ? '750' : '20000.09'} Hz`)
    }
    await enter(page, 'A Frequency exact', invalid)
    await expect(alert).toHaveText('Enter 0.1 to 20000 Hz. Previous value retained.')
    await expect(field).toHaveValue(valid)
    await expect(readings).toContainText(`Generator A · ${valid} Hz`)
  }
})

test('reveals a hidden tone, resolves a product and reopens the measured alias muted', async ({ page }) => {
  await page.setViewportSize({ width: 1278, height: 828 })
  await page.goto('./analysis.html')
  const readings = page.locator('.workspace-readings')
  await expect(readings).toContainText('Generator A · 440 Hz')
  await button(page, 'Pause').click()
  const examples = page.getByLabel('Try a spectrum example')
  await examples.selectOption({ label: 'Hidden peak · 1,132.18 Hz' })
  await expect(page.locator('.outside')).toContainText('above 1 kHz')
  await button(page, 'Auto Set').click()
  await expect(page.getByRole('status')).toContainText('range locked')
  await expect(readings).toContainText('0.25 u/div')
  await button(page, 'Undo').click()
  await expect(readings).toContainText('0.5 u/div')
  await button(page, 'Show peak').click()
  await expect(page.locator('.outside')).toHaveCount(0)
  await button(page, 'Expand spectrum').click()
  await expect(readings).toContainText('Generator A · 1132.18 Hz')
  await expect(readings).toContainText('#193 · 1130.859375 Hz')
  await expect(page.getByLabel('Spectrum range')).toHaveValue('Locked')
  await expect(page.locator('#scope')).toBeHidden()
  await examples.selectOption({ label: 'Product · 750 Hz × 750 Hz' })
  await expect(page.locator('.outside')).toContainText('1.5 kHz peak')
  await page.getByLabel('Spectrum range').selectOption('Auto')
  await expect(page.locator('.outside')).toHaveCount(0)
  await expect(readings).toContainText('0 Hz – 2 kHz')
  await examples.selectOption({ label: 'Between bins · 1 kHz' })
  await expect(readings).toContainText('#171 · 1001.953125 Hz')
  await expect(readings).toContainText('0.93037 u peak · -0.63 dB')
  await examples.selectOption({ label: 'On a bin · 750 Hz' })
  await expect(readings).toContainText('1 u peak · 0 dB')
  await examples.selectOption({ label: 'Sample 750 Hz at 1 kHz' })
  await expect(readings).toContainText('750 Hz → 250 Hz alias')
  await expect(readings).toContainText('#250 · 250 Hz')
  await button(page, 'Capture').click()
  await expect(button(page, 'CSV')).toBeVisible()
  await button(page, 'Zoom spectrum in').click()
  await expect(button(page, 'CSV')).toBeVisible()
  await button(page, 'Share').click()
  const link = await page.getByLabel('Experiment link').inputValue()
  await page.goto(link)
  await button(page, 'Analysis').click()
  await expect(readings).toContainText('#250 · 250 Hz')
  await expect(button(page, 'Enable audio')).toBeVisible()
})

test('paused records survive workspace changes, cursor drags and frequency zoom', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', '3D picking reference')
  await page.goto('./?diagnostics=1')
  const part = () =>
    page.locator('#bench').evaluate((canvas) =>
      (
        canvas as HTMLCanvasElement & {
          inspectPart?: (key: string) => {
            x: number
            y: number
            camera: number[]
            index: number
            epoch: number
            calls: number
          }
        }
      ).inspectPart?.('spectrum'),
    )
  await expect.poll(async () => (await part())?.calls).toBeGreaterThan(0)
  await button(page, 'Controls').click()
  await enter(page, 'A Frequency exact', '1k')
  await expect(page.getByLabel('A Frequency exact')).toHaveValue('1000')
  await enter(page, 'A Frequency exact', '1ms')
  await expect(page.getByRole('alert')).toContainText('Previous value retained')
  await expect(page.getByLabel('A Frequency exact')).toHaveValue('1000')
  await button(page, 'Pause').click()
  await button(page, 'Inspect').click()
  await enter(page, 'Cursor 2 (s)', '1ms')
  const panel = page.locator('aside')
  await expect(panel).toContainText('Δt 1 ms · 1/Δt 1 kHz · Δy 0 u')
  const before = await part()
  if (!before) throw Error('Missing CRT')
  await page.mouse.dblclick(before.x, before.y)
  await expect(page.getByLabel('Expanded screens')).toHaveValue('spectrum')
  await expect(page.getByLabel('Bin cursor')).toHaveValue('171')
  await button(page, 'Show both displays').click()
  await page.getByLabel('Split position').press('ArrowLeft')
  await page.getByLabel('Snap cursors').selectOption('Sample')
  const rect = await page.locator('#scope').boundingBox()
  if (!rect) throw Error('Missing trace')
  const x = (fraction: number) => rect.x + (rect.width * (9 + 250 * fraction)) / 268
  const y = rect.y + rect.height / 2
  await page.mouse.move(x(0.2), y)
  await page.mouse.down()
  await page.mouse.move(x(0.4), y, { steps: 4 })
  await page.mouse.up()
  await expect(panel).toContainText('Δt 2 ms · 1/Δt 500 Hz')
  await button(page, 'Mark one period').click()
  await expect(panel).toContainText('Δt 1 ms · 1/Δt 1 kHz')
  await button(page, 'Amplitude').click()
  await enter(page, 'Cursor 1 (u)', '-0.4')
  await enter(page, 'Cursor 2 (u)', '0.4')
  await expect(panel).toContainText('Δy 0.8 u')
  await button(page, 'Time').click()
  await button(page, 'Zoom spectrum in').click()
  await button(page, 'Return to bench').click()
  await expect.poll(part).toMatchObject({ index: before.index, epoch: before.epoch, camera: before.camera })
  await expect(panel).toContainText('Δt 1 ms · 1/Δt 1 kHz')
  await button(page, 'Step one sample').click()
  await expect.poll(async () => (await part())?.index).toBe(before.index + 1)
})

test('a small frequency drag is reversible and Shift gives finer control', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', '3D picking reference')
  await page.goto('./?diagnostics=1')
  await button(page, 'Controls').click()
  const field = page.getByLabel('A Frequency exact')
  const part = () =>
    page
      .locator('#bench')
      .evaluate((el) =>
        (
          el as HTMLCanvasElement & { inspectPart?: (key: string) => { x: number; y: number; calls: number } }
        ).inspectPart?.('a.hz'),
      )
  await expect.poll(async () => (await part())?.calls).toBeGreaterThan(0)
  const knob = await part()
  if (!knob) throw Error('Missing frequency dial')
  await page.mouse.move(knob.x, knob.y)
  await page.mouse.down()
  await page.mouse.move(knob.x, knob.y - 51)
  expect(Number(await field.inputValue())).toBeGreaterThan(500)
  expect(Number(await field.inputValue())).toBeLessThan(600)
  await page.mouse.move(knob.x, knob.y)
  await page.mouse.up()
  await expect(field).toHaveValue('440')
  await expect(button(page, 'Undo')).toBeDisabled()
  await page.keyboard.down('Shift')
  await page.mouse.down()
  await page.mouse.move(knob.x, knob.y - 51)
  await page.mouse.up()
  await page.keyboard.up('Shift')
  expect(Number(await field.inputValue())).toBeGreaterThan(440)
  expect(Number(await field.inputValue())).toBeLessThan(455)
  await page.mouse.dblclick(knob.x, knob.y)
  await expect(field).toHaveValue('440')
})

test('separates a passing residual from a complete null and runs commands once', async ({ page }) => {
  await page.goto('./#lab=5')
  await enter(page, 'B Phase exact', '179deg')
  await expect(page.locator('.result')).toContainText('0.00494 RMS remaining')
  await enter(page, 'B Phase exact', 'π')
  await expect(page.locator('.result')).toContainText('Complete cancellation')
  const shortcuts = button(page, 'Shortcuts')
  await shortcuts.focus()
  await shortcuts.press('Enter')
  const search = page.getByLabel('Search commands')
  await search.fill('precision')
  await search.press('Enter')
  await expect(search).toHaveCount(0)
  await expect(shortcuts).toBeFocused()
  await page.keyboard.press('d')
  await expect(page.getByLabel('Clean precision mode')).toBeChecked()
  await shortcuts.click()
  await search.fill('precision')
  await search.press('Shift+Enter')
  await expect(search).toBeFocused()
  await search.press('Escape')
  await expect(page.getByLabel('Clean precision mode')).not.toBeChecked()
})

test('each exported CRT has its own units and maths previews preserve the signal path', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Canvas export reference')
  // Inspect the same painted text that goes into the Notebook PNG, not the HTML legend.
  await page.addInitScript(() => {
    const draw = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y, maxWidth) {
      if (this.canvas.id === 'scope' && (y === 8.5 || y === 125)) {
        const previous = y === 8.5 && x === 9 ? '' : (this.canvas.dataset.labels ?? '')
        this.canvas.dataset.labels = `${previous}${text} `
      }
      draw.call(this, text, x, y, maxWidth)
    }
  })
  await page.goto('./analysis.html')
  await page.getByLabel('Try a spectrum example').selectOption({ label: 'Product · 750 Hz × 750 Hz' })
  await button(page, 'Pause').click()
  await button(page, 'Controls').click()
  await button(page, 'B').click()
  await enter(page, 'B Phase exact', 'π/2')
  await button(page, 'Scope').click()
  await page.getByLabel('Filter', { exact: true }).selectOption('High-pass')
  const q = page.getByLabel('Q', { exact: true })
  await expect(q).toHaveValue('0.7071')
  await q.focus()
  await q.blur()
  const crt = page.locator('#scope')
  const view = page.getByLabel('View', { exact: true })
  await expect(crt).toHaveAttribute('data-labels', /High-pass\(A×B\).*µs\/div.*u\/div/)
  for (const [plot, units] of [
    ['XY', /1:1.*Δφ 90°/],
    ['Unit circle', /rad.*cos 1.*sin 0/],
    ['Helix', /T .*rad\/s.*View/],
    ['Harmonic stack', /k=1.*750 Hz.*Σ/],
    ['Spectrogram', /t →.*Hz.*dB/],
    ['Waterfall', /Hz.*dB.*Newer/],
    ['Phasors', /Σ 1.414 u ∠45°/],
  ] as const) {
    await view.selectOption(plot)
    await expect(crt).toHaveAttribute('data-labels', units)
    await expect(crt).not.toHaveAttribute('data-labels', /\/div|P-P/)
  }
  await expect(page.locator('.signal-note')).toContainText(
    'Mathematical demonstration · A+B (sines) · Signal: High-pass(A×B)',
  )
  await button(page, 'Use equal-frequency sines · A+B').click()
  await expect(page.getByLabel('Filter', { exact: true })).toHaveValue('Bypass')
  await button(page, 'Undo').click()
  await button(page, 'Share').click()
  const link = await page.getByLabel('Experiment link').inputValue()
  expect(JSON.parse(decodeURIComponent(new URL(link).hash.slice(3)))).toMatchObject({
    mix: 'A×B',
    filter: 'High-pass',
    q: Math.SQRT1_2,
    b: { phase: 90 },
  })
})
