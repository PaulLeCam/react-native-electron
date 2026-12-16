import { defineConfig } from 'vitest/config'

import { inlineWorker } from './build/inlineWorker.ts'

export default defineConfig({
  plugins: [inlineWorker()],
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
  },
})
