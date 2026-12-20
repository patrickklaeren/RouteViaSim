import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: '*.spec.ts',
  use: { baseURL: process.env.TEST_URL || 'http://localhost:5188', viewport: { width: 1440, height: 900 } },
})
