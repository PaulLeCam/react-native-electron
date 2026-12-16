import { MakerZIP } from '@electron-forge/maker-zip'
import { VitePlugin } from '@electron-forge/plugin-vite'
import type { ForgeConfig, ForgePackagerOptions } from '@electron-forge/shared-types'

// macOS signing is optional: set MACOS_SIGN_IDENTITY to a code signing identity, such as
// "Developer ID Application: Name (TEAMID)", to sign the app. Notifications need a signed app.
// Also set APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD and APPLE_TEAM_ID to notarize it.
function getMacOSSigning(): Pick<ForgePackagerOptions, 'osxSign' | 'osxNotarize'> {
  const identity = process.env.MACOS_SIGN_IDENTITY
  if (identity == null || identity === '') {
    return {}
  }
  const { APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD, APPLE_TEAM_ID } = process.env
  return {
    osxSign: { identity },
    osxNotarize:
      APPLE_ID && APPLE_APP_SPECIFIC_PASSWORD && APPLE_TEAM_ID
        ? { appleId: APPLE_ID, appleIdPassword: APPLE_APP_SPECIFIC_PASSWORD, teamId: APPLE_TEAM_ID }
        : undefined,
  }
}

const config: ForgeConfig = {
  packagerConfig: {
    asar: true,
    ...getMacOSSigning(),
  },
  makers: [new MakerZIP({})],
  plugins: [
    new VitePlugin({
      build: [
        { entry: 'src/main.ts', config: 'vite.main.config.mts', target: 'main' },
        { entry: 'src/preload.ts', config: 'vite.preload.config.mts', target: 'preload' },
      ],
      renderer: [{ name: 'main_window', config: 'vite.renderer.config.mts' }],
    }),
  ],
}

export default config
