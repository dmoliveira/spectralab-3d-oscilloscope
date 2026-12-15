import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test('the physical power rocker works repeatedly at the same position, even during discharge', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'WebGL2 reference')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const startTime = new Date('2026-12-15T00:00:00Z')
  await page.clock.install({ time: startTime })
  await page.goto('./?diagnostics=1')
  const rocker = () =>
    page.locator('#bench').evaluate((el) => {
      type Part = { x: number; y: number; charge: number; index: number; calls: number }
      return (el as HTMLCanvasElement & { inspectPart?: (id: string) => Part }).inspectPart?.('power')
    })
  await expect.poll(async () => (await rocker())?.calls).toBeGreaterThan(0)
  const start = await rocker()
  if (!start) throw Error('Missing power switch')
  const press = () => page.mouse.click(start.x, start.y)
  const charge = async () => (await rocker())?.charge
  await press()
  await expect(button(page, 'Power on')).toBeVisible()
  await expect.poll(charge).toBe(0)
  const off = await rocker()
  if (!off) throw Error('Missing switch in standby')
  expect(Math.hypot(off.x - start.x, off.y - start.y)).toBeLessThan(4)
  await press()
  await expect(button(page, 'Pause')).toBeVisible()
  await expect.poll(charge).toBe(1)
  await expect.poll(async () => (await rocker())?.index).toBeGreaterThan(off.index)
  // A single software-rendered WebGL frame can outlast the fade on CI.
  // Advance the browser clock to reproducible points on each side of the reversal.
  await page.clock.pauseAt(new Date(startTime.getTime() + 120000))
  await press()
  await page.clock.fastForward(180)
  const partial = await charge()
  if (!partial) throw Error('Expected residual charge')
  expect(partial).toBeLessThan(1)
  await press()
  expect(await charge()).toBe(partial)
  await page.clock.fastForward(160)
  expect(await charge()).toBeGreaterThan(partial)
  await page.clock.fastForward(850)
  expect(await charge()).toBe(1)
  await expect(button(page, 'Enable audio')).toBeVisible()
})

test('Learn explains the 3D faceplate without operating it or changing a running lab', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'WebGL2 reference')
  await page.goto('./?diagnostics=1#lab=5')
  type Part = { x: number; y: number; index: number }
  const part = (id: string) =>
    page
      .locator('#bench')
      .evaluate(
        (canvas, id) =>
          (canvas as HTMLCanvasElement & { inspectPart?: (id: string) => Part }).inspectPart?.(id),
        id,
      )
  await expect.poll(async () => (await part('b.phase'))?.index).toBeGreaterThan(0)
  const field = page.getByLabel('B Phase exact')
  await field.fill('135')
  await field.press('Enter')
  const phase = await part('b.phase')
  if (!phase) throw Error('Missing phase knob')
  await page.mouse.move(phase.x, phase.y)
  await expect(page.getByRole('tooltip')).toContainText('135°')
  await page.keyboard.press('e')
  const heading = page.locator('aside h2')
  await expect(heading).toHaveText('B Phase')
  await page.getByRole('slider', { name: 'Practice B Phase' }).press('End')
  await expect(page.getByRole('img', { name: /B Phase at 360°/ })).toBeVisible()
  await page.mouse.dblclick(phase.x, phase.y)
  for (const [id, name] of [
    ['power', 'Power'],
    ['mute', 'Audio monitor'],
    ['scope', 'Oscilloscope'],
    ['spectrum', 'Spectrum analyser'],
  ]) {
    const hit = await part(id)
    if (!hit) throw Error(`Missing ${name}`)
    await page.mouse.move(hit.x, hit.y)
    await expect(page.getByRole('tooltip')).toContainText(name)
    await page.mouse.click(hit.x, hit.y)
    await expect(heading).toHaveText(name)
    await expect(page.getByRole('tooltip')).toHaveCount(0)
  }
  // The number printed between two knobs is a target in its own right.
  const frequency = await part('a.hz')
  const peak = await part('a.peak')
  if (!frequency || !peak) throw Error('Missing channel A')
  await page.mouse.click((frequency.x + peak.x) / 2, (frequency.y + peak.y) / 2)
  await expect(heading).toHaveText('A Frequency')
  await button(page, 'Capture').click()
  await expect(heading).toHaveText('Capture')
  await page.keyboard.press('Escape')
  await expect(field).toHaveValue('135')
  await expect(button(page, 'Pause')).toBeVisible()
  await expect(button(page, 'Enable audio')).toBeVisible()
  await page.mouse.click(phase.x, phase.y)
  await expect(field).toBeFocused()
})

test('visual presets restore a customised experiment and reset to the lesson independently', async ({
  page,
}) => {
  await page.goto('./#lab=5')
  const field = page.getByLabel('B Phase exact')
  await field.fill('135')
  await field.press('Enter')
  await page.keyboard.press('x')
  await button(page, 'Sine helix').click()
  await button(page, 'Advance 15°').click()
  await expect(page.getByText(/A angle: 15°/)).toBeVisible()
  await page.keyboard.press('[')
  await page.keyboard.press('[')
  await expect(page.getByText(/A angle: 345°/)).toBeVisible()
  await button(page, 'Reset view').click()
  await expect(page.getByText(/A angle: 0°/)).toBeVisible()
  await button(page, 'Restore experiment').click()
  await expect(field).toHaveValue('135')
  await button(page, 'Reset to defaults').click()
  await expect(field).toHaveValue('0')
  await button(page, 'Undo').click()
  await expect(field).toHaveValue('135')
  await button(page, 'Back to lab').click()
  await expect(field).toHaveValue('135')
})

test('camera shortcuts, palette search and typing in the notebook', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'WebGL2 reference')
  await page.goto('./?diagnostics=1')
  const camera = () =>
    page
      .locator('#bench')
      .evaluate((el) =>
        (
          el as HTMLCanvasElement & { inspectPart?: (id: string) => { camera: number[]; calls: number } }
        ).inspectPart?.('b.phase'),
      )
  await expect.poll(async () => (await camera())?.calls).toBeGreaterThan(0)
  const pose = async () => (await camera())?.camera.map((n) => n.toFixed(4))
  const start = await pose()
  await page.keyboard.press('6')
  await expect.poll(async () => (await camera())?.camera[2]).toBeLessThan(0)
  await page.keyboard.press('0')
  await expect.poll(pose).toEqual(start)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('=')
  await expect.poll(pose).not.toEqual(start)
  await page.keyboard.press('r')
  await expect.poll(pose).toEqual(start)
  // With reduced motion, both tubes should go completely dark on the first frame.
  const pixel = () =>
    page
      .locator('#scope,#spectrum')
      .evaluateAll((screens) =>
        screens.map((s) => (s as HTMLCanvasElement).getContext('2d')?.getImageData(150, 80, 1, 1).data[1]),
      )
  const lit = await pixel()
  await page.keyboard.press('p')
  await expect(button(page, 'Power on')).toBeVisible()
  const off = await pixel()
  expect(off[0]).toBe(off[1])
  expect(off).not.toEqual(lit)
  await page.keyboard.press('p')
  await expect.poll(pixel).toEqual(lit)
  await page.keyboard.press('Control+k')
  const search = page.getByRole('combobox', { name: 'Search commands' })
  await expect(search).toBeFocused()
  await search.fill('notebook')
  await search.press('Enter')
  const notes = page.getByLabel('Lab notes')
  await notes.pressSequentially('tr6x?pm')
  await expect(notes).toHaveValue('tr6x?pm')
  await expect(button(page, 'Enable audio')).toBeVisible()
  await expect(button(page, 'Pause')).toBeVisible()
  // The camera fits the available width; compare at the same viewport as the initial pose.
  await button(page, 'Close panel').click()
  await expect.poll(pose).toEqual(start)
})

test('bench style persists locally; mechanical sounds and the tone start off', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'WebGL2 and audio reference')
  await page.setViewportSize({ width: 320, height: 760 })
  await page.goto('./')
  await expect(page.locator('footer .release')).toContainText(/v\d+\.\d+\.\d+/)
  await expect(page.getByRole('link', { name: 'GitHub', exact: true })).toHaveAttribute(
    'href',
    'https://github.com/dmoliveira/spectralab-3d-oscilloscope',
  )
  await button(page, 'Customise').click()
  await button(page, 'Midnight').click()
  await button(page, 'Night shift').click()
  await button(page, 'front sticker: Orbit').click()
  await button(page, 'front sticker: Studio').click()
  await button(page, 'Rear').click()
  await button(page, 'rear sticker: Pixel').click()
  await page.getByLabel('Pocket RMS meter').check()
  await expect(page.locator('.meter')).toContainText('0.28')
  const sounds = page.getByLabel('Mechanical sounds', { exact: true })
  await sounds.check()
  await expect(page.getByLabel('Mechanical volume')).toBeVisible()
  await expect(button(page, 'Enable audio')).toBeVisible()
  await page.reload()
  await button(page, 'Customise').click()
  await expect(sounds).not.toBeChecked()
  await expect(button(page, 'Midnight')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.workspace')).toHaveAttribute('data-room', 'Night shift')
  await expect(button(page, 'front sticker: Studio')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('6')
  await expect(button(page, 'rear sticker: Pixel')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Reset style').click()
  await expect(button(page, 'Classic')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.workspace')).toHaveAttribute('data-room', 'Workshop')
  expect(await page.evaluate(() => document.body.scrollWidth - innerWidth)).toBe(0)
})

test('stickers cross a visible edge by dragging and stay individually editable after reload', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'WebGL2 reference')
  await page.goto('./stickers.html?diagnostics=1')
  const canvas = page.locator('#bench')
  const placement = () => page.evaluate(() => JSON.parse(localStorage.getItem('bench-1') ?? '{}').stickers)
  await button(page, 'Top').click()
  await button(page, 'top sticker: Bolt').click()
  await button(page, 'Increase sticker size').click()
  await button(page, 'Rotate sticker right').click()
  const [start] = await placement()
  await page.keyboard.press('2')
  await expect
    .poll(() =>
      canvas.evaluate((el) => {
        const pose = (
          el as HTMLCanvasElement & { inspectPart?: (id: string) => { camera: number[] } }
        ).inspectPart?.('power')
        return pose && pose.camera[0] > 500 && pose.camera[2] > 500
      }),
    )
    .toBe(true)
  // In Orbit the upper case is above the screens; the right wall is to
  // their right. Place by tapping, then grab that print and cross the fold.
  const box = await canvas.boundingBox()
  if (!box) throw Error('Missing bench')
  const x = box.x + box.width * 0.57,
    y = box.y + box.height * 0.25
  await page.mouse.click(x, y)
  expect((await placement())[0]).toMatchObject({ side: 'Top', x: expect.any(Number) })
  expect((await placement())[0].x).not.toBe(start.x)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.74, box.y + box.height * 0.68, { steps: 9 })
  await page.mouse.up()
  const [moved] = await placement()
  expect(moved).toMatchObject({ side: 'Right', design: 'Bolt', size: start.size, angle: start.angle + 90 })
  await button(page, 'Right').click()
  await button(page, 'right sticker: Bolt').click()
  await button(page, 'Decrease sticker size').click()
  const copies = await placement()
  expect(copies).toHaveLength(2)
  expect(copies[1].size).toBeLessThan(copies[0].size)
  await page.reload()
  await page.getByLabel('Edit sticker').selectOption('0')
  await expect(page.getByRole('slider', { name: 'Sticker rotation' })).toHaveValue(String(moved.angle))
  await page.locator('.print-position summary').click()
  await page.getByRole('combobox', { name: 'Move to' }).selectOption('Bottom')
  await expect(page.getByLabel('Edit sticker')).toHaveValue('0')
  expect((await placement())[0].side).toBe('Bottom')
  await button(page, 'Remove').click()
  expect(await placement()).toEqual(copies.slice(1))
  await expect(button(page, 'Enable audio')).toBeVisible()
})
