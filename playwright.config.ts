import { defineConfig } from '@playwright/test'

const local = 'http://127.0.0.1:4173/spectralab-3d-oscilloscope/'
export default defineConfig({
  testDir: 'tests/browser',
  timeout: 120000,
  expect: { timeout: 10000 },
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: process.env.LAB_URL || local,
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium', launchOptions: { args: ['--enable-unsafe-swiftshader'] } },
    },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: process.env.LAB_URL
    ? undefined
    : {
        command: 'npm run preview -- --host 127.0.0.1 --strictPort',
        url: local,
        reuseExistingServer: false,
      },
})
