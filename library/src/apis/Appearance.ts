import { Appearance as WebAppearance } from 'react-native-web'

import { callRemote } from '../renderer/remote.js'
import type { ThemeSource } from '../types.js'

type AppearanceType = typeof WebAppearance

function setColorScheme(scheme: Parameters<AppearanceType['setColorScheme']>[0]): void {
  WebAppearance.setColorScheme(scheme)

  const remote = window.ReactNativeElectron?.appearance
  if (remote == null) {
    return
  }
  const source: ThemeSource = scheme === 'light' || scheme === 'dark' ? scheme : 'system'
  callRemote('appearance', 'setColorScheme', () => remote.setThemeSource(source)).catch(
    (error: unknown) => {
      if ((error as { code?: string }).code !== 'ERR_UNAVAILABLE') {
        console.warn('react-native-electron: failed to set the native color scheme', error)
      }
    },
  )
}

/**
 * React Native for Web's `Appearance`, with `setColorScheme()` also setting Electron's
 * `nativeTheme.themeSource` (app-wide) when the window is attached with the `appearance` module
 */
export const Appearance: AppearanceType = {
  getColorScheme: () => WebAppearance.getColorScheme(),
  setColorScheme,
  addChangeListener: (listener) => WebAppearance.addChangeListener(listener),
}
