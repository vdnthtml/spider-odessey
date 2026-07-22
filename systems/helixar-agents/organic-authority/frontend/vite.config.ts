import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  return {
    plugins: [react()],
    server: {
      port: 3000,
      proxy: { '/api': env.VITE_PROXY_TARGET || 'http://127.0.0.1:8000' },
    },
    test: {
      environment: 'jsdom',
      setupFiles: './src/test/setup.ts',
      css: true,
      include: ['src/test/**/*.test.ts', 'src/test/**/*.test.tsx'],
    },
  }
})
