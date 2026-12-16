import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      // App code imports react-native-electron directly, the alias covers third-party React Native libraries
      { find: /^react-native$/, replacement: 'react-native-electron' },
      // Expo modules implemented by react-native-electron, imported by their Expo name
      { find: /^expo-application$/, replacement: 'react-native-electron/application' },
      { find: /^expo-clipboard$/, replacement: 'react-native-electron/clipboard' },
      { find: /^expo-device$/, replacement: 'react-native-electron/device' },
      { find: /^expo-keep-awake$/, replacement: 'react-native-electron/keep-awake' },
      { find: /^expo-localization$/, replacement: 'react-native-electron/localization' },
      { find: /^expo-notifications$/, replacement: 'react-native-electron/notifications' },
      { find: /^expo-print$/, replacement: 'react-native-electron/print' },
      { find: /^expo-screen-capture$/, replacement: 'react-native-electron/screen-capture' },
      { find: /^expo-secure-store$/, replacement: 'react-native-electron/secure-store' },
      { find: /^expo-sqlite\/kv-store$/, replacement: 'react-native-electron/sqlite-kv-store' },
      { find: /^expo-sqlite$/, replacement: 'react-native-electron/sqlite' },
    ],
    // Forge enables this by default, which breaks resolving dependencies of pnpm-linked packages
    preserveSymlinks: false,
  },
})
