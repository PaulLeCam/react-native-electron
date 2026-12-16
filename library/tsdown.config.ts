import { defineConfig } from 'tsdown'

import { inlineWorker } from './build/inlineWorker.ts'

export default defineConfig({
  entry: [
    'src/index.ts',
    'src/clipboard.ts',
    'src/application.ts',
    'src/localization.ts',
    'src/keep-awake.ts',
    'src/secure-store.ts',
    'src/device.ts',
    'src/screen-capture.ts',
    'src/print.ts',
    'src/notifications.ts',
    'src/sqlite.ts',
    'src/sqlite-kv-store.ts',
    'src/main.ts',
    'src/preload.ts',
  ],
  platform: 'neutral',
  target: 'es2024',
  dts: true,
  unbundle: true,
  // Node built-ins are only imported by main-process modules
  deps: { neverBundle: [/^node:/] },
  plugins: [inlineWorker()],
})
