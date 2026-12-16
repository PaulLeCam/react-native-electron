import { app } from 'electron'

import { channel } from '../../shared/channels.js'
import type { ModuleContext } from '../attach.js'

export function register({ onSync }: ModuleContext): void {
  onSync(channel('localization', 'systemLanguages'), (): Array<string> => {
    const languages = app.getPreferredSystemLanguages()
    return languages.length > 0 ? languages : [app.getSystemLocale()]
  })
}
