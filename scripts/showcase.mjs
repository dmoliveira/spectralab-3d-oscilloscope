import { chromium } from 'playwright'
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'

// Run against `npm run dev` or point LAB_URL at a nested production preview.
const base = process.env.LAB_URL || 'http://127.0.0.1:5173/spectralab-3d-oscilloscope/'
await mkdir('docs/images', { recursive: true })
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
const click = async (name) => page.getByRole('button', { name, exact: true }).click()
const settle = async () =>
  page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      ),
  )
const snap = async (name) => {
  await settle()
  await sharp(await page.screenshot())
    .webp({ quality: 92 })
    .toFile(`docs/images/${name}.webp`)
}
try {
  await page.goto(`${base}?diagnostics=1`)
  await page.waitForFunction(() => document.querySelector('#bench')?.inspectPart?.('b.phase')?.index > 0)
  await snap('instrument')
  await click('Try it')
  await page.getByLabel('B Phase exact').fill('180')
  await page.keyboard.press('Enter')
  await page.getByText('Measured successfully', { exact: false }).waitFor()
  await snap('cancellation')
  await click('Try 442 Hz')
  await page.getByText(/Peak spacing: 0\.5/).waitFor()
  await snap('beats')
  await click('SpectraLab home experiment')
  await click('Explore freely')
  for (const camera of ['Front', 'Rear', 'Main CRT', 'Controls', 'Bench view']) {
    await click('Camera view')
    await page.locator('.menu').getByText(camera, { exact: true }).click()
    if (camera !== 'Bench view') await snap(camera.toLowerCase().replace(' ', '-'))
  }
  await click('Customise')
  await click('Orchid')
  await click('Night shift')
  await page.getByLabel('Pocket RMS meter').check()
  await click('front sticker: Sunset')
  await click('Right')
  await click('right sticker: Studio')
  await click('Top')
  await click('top sticker: Orbit')
  await page.locator('.print-position summary').click()
  await page.getByRole('slider', { name: 'Horizontal' }).press('End')
  await page.locator('.print-position summary').click()
  await page.keyboard.press('2')
  await click('Increase sticker size')
  await page.getByRole('button', { name: 'Rotate sticker', exact: true }).hover()
  await snap('customise')
  await click('Reset style')
  await page.keyboard.press('r')
  await click('Visual maths')
  await page.getByLabel('Main display').selectOption('Helix')
  await snap('helix')
  await click('Capture')
  await page.getByRole('button', { name: 'CSV' }).waitFor()
  await page.locator('.toast').waitFor({ state: 'hidden' })
  await snap('notebook')
  await click('SpectraLab home experiment')
  await page.setViewportSize({ width: 390, height: 844 })
  await snap('phone')
  await page.setViewportSize({ width: 1600, height: 800 })
  await page.addStyleTag({
    content: `
    header,.bar,.bottom,footer,.toast{display:none}
    main{height:800px}.workspace{background-size:100% 100%}
    .stage{width:1080px;height:610px;margin:95px 0 0 510px;flex:none}
    .shadow{width:1040px}
    .poster{position:absolute;inset:0;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;
      padding-left:66px;background:linear-gradient(90deg,#101416fb 1%,#0e1418ef 24%,transparent 62%)}
    .poster img{width:74px;margin-bottom:26px}
    .poster strong{font-weight:750;font-size:80px;letter-spacing:-4.5px}
    .poster p{font-size:33px;font-weight:530;color:#dddcd6;line-height:1.4;margin:18px 0 38px}
    .poster small{font:600 19px var(--mono);letter-spacing:3px;color:#ffa370}
    .poster svg{margin-top:24px;width:350px;height:85px}
  `,
  })
  await page.evaluate(() => {
    const poster = document.createElement('div')
    poster.className = 'poster'
    poster.innerHTML = `<img src="mark.svg" alt=""><strong>SpectraLab</strong>
      <p>3D Oscilloscope &amp;<br>FFT Spectrum Analyser</p>
      <small>OS–8800  /  INTERACTIVE LAB</small>
      <svg viewBox="0 0 350 85">${['#79efb6', '#ffb95a'].map((col, j) => `<polyline fill="none" stroke="${col}" stroke-width="3" points="${Array.from({ length: 351 }, (_, i) => [i, 42 + (j ? 20 : 29) * Math.sin((i * Math.PI) / (j ? 32 : 58) + j * 1.6)]).join(' ')}"/>`).join('')}</svg>`
    document.querySelector('.workspace').append(poster)
  })
  await settle()
  await sharp(await page.screenshot())
    .webp({ quality: 95 })
    .toFile('public/hero.webp')
} finally {
  await browser.close()
}
