import { defineConfig } from 'vite'

export default defineConfig({
  base: '/spectralab-3d-oscilloscope/',
  worker: { format: 'es' },
  build: { target: 'es2022', chunkSizeWarningLimit: 650 },
})
