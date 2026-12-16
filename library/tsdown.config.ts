import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: ['src/index.ts', 'src/clipboard.ts', 'src/main.ts', 'src/preload.ts'],
  platform: 'neutral',
  target: 'es2024',
  dts: true,
  unbundle: true,
})
