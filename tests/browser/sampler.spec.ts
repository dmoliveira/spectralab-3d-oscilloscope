import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const sampler = (page: Page) => page.getByLabel('Teaching sampler', { exact: true })
async function enter(page: Page, name: string, value: string) {
  const field = page.getByLabel(name, { exact: true })
  await field.fill(value)
  await field.press('Enter')
}

test('manual teaching restores edge correction after sampling the full 750 Hz triangle', async ({ page }) => {
  await page.goto('./analysis.html')
  await button(page, 'Pause').click()
  await button(page, 'Controls').click()
  await page.getByLabel('Waveform', { exact: true }).selectOption('Triangle')
  await enter(page, 'A Frequency exact', '750')
  const ideal = page.getByLabel('Ideal sampled', { exact: true })
  await expect(ideal).not.toBeChecked()
  await button(page, 'FFT').click()
  await sampler(page).selectOption('1000')
  await expect(page.locator('aside')).toContainText(/Ideal samples/i)
  const bin = page.locator('.workspace-readings .bin-summary')
  await expect(bin).toContainText('#250 · 250 Hz')
  await expect(bin).toContainText('0.4 u peak')
  await button(page, 'A').click()
  await expect(ideal).toBeChecked()
  await expect(ideal).toBeDisabled()
  await button(page, 'FFT').click()
  await sampler(page).selectOption('0')
  await expect(page.getByLabel('Window', { exact: true })).toHaveValue('Hann')
  await button(page, 'A').click()
  await expect(ideal).toBeEnabled()
  await expect(ideal).not.toBeChecked()
  await button(page, 'Inspect').click()
  await expect(page.locator('.metrics')).toContainText('Peak0.39167')
})

test('the Analysis alias example keeps both sampling modes in a saved capture', async ({ page }) => {
  await page.goto('./analysis.html')
  await page.getByLabel('Try a spectrum example').selectOption({ label: 'Sample 750 Hz at 1 kHz' })
  const bin = page.locator('.workspace-readings .bin-summary')
  await expect(bin).toContainText('#250 · 250 Hz')
  await button(page, 'Controls').click()
  await button(page, 'FFT').click()
  await expect(sampler(page)).toHaveValue('1000')
  await sampler(page).selectOption('2000')
  await expect(page.locator('aside')).toContainText(/Ideal samples/i)
  await expect(bin).toContainText('#750 · 750 Hz')
  await button(page, 'Capture').click()
  await page.getByLabel('Snapshot name').fill('Teaching')
  await button(page, 'Save snapshot').click()
  const saved = button(page, 'Teaching · samples')
  await expect(saved).toBeVisible()
  await page.reload()
  await button(page, 'Notebook').click()
  await saved.click()
  await button(page, 'Notebook').click()
  const download = page.waitForEvent('download')
  await button(page, 'Metadata').click()
  const meta = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  expect(meta).toMatchObject({
    sampleRate: 2000,
    preset: { sampler: 2000, ideal: false },
    sampling: { configuredIdeal: false, effectiveIdeal: true },
    transform: 'Rectangular DFT',
  })
})

test('the guided alias lesson measures 300 Hz then 700 Hz with ideal teaching samples', async ({ page }) => {
  await page.goto('./#lab=10')
  const panel = page.locator('aside')
  await expect(panel).toContainText('1,000 samples')
  await enter(page, 'Prediction (Hz)', '300')
  await button(page, 'Check direct DFT').click()
  await expect(panel).toContainText('Measured peak: 300 Hz')
  await button(page, 'Sample at 2,000 Hz').click()
  await expect(panel).toContainText('Measured peak: 700 Hz')
  await button(page, 'Controls').click()
  await button(page, 'FFT').click()
  await expect(sampler(page)).toHaveValue('2000')
  await expect(panel).toContainText(/Ideal samples/i)
})
