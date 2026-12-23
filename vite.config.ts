/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Relative base so built assets resolve under the GitHub Pages subpath
  // (https://nickveys.github.io/modem-file-transfer-protocols/).
  base: './',
  build: { outDir: 'dist', target: 'es2022' },
  test: { environment: 'node' },
})
