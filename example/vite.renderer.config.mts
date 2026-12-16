import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  resolve: {
    // App code imports react-native-electron directly, the alias covers third-party React Native libraries
    alias: [{ find: /^react-native$/, replacement: 'react-native-electron' }],
    // Forge enables this by default, which breaks resolving dependencies of pnpm-linked packages
    preserveSymlinks: false,
  },
})
