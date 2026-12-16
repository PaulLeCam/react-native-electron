import { nativeTheme } from 'electron'

import { channel } from '../../shared/channels.js'
import type { ModuleContext } from '../attach.js'

const THEME_SOURCES = new Set(['light', 'dark', 'system'])

export function register({ handle }: ModuleContext): void {
  handle(channel('appearance', 'setThemeSource'), (_event, source) => {
    if (typeof source !== 'string' || !THEME_SOURCES.has(source)) {
      throw new Error('Invalid theme source')
    }
    nativeTheme.themeSource = source as typeof nativeTheme.themeSource
  })
}
