import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Vitest 2 bundles Vite 5 types while this app runs Vite 6. The plugin is
  // runtime-compatible; the narrow cast avoids exposing those duplicate types.
  plugins: [react() as never],
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    include: ['src/**/*.test.{ts,tsx}'],
    css: true,
  },
})
