import { clipboard } from 'electron'

import { channel } from '../../shared/channels.js'
import type { ModuleContext } from '../attach.js'

export function register({ handle }: ModuleContext): void {
  handle(channel('clipboard', 'getText'), () => clipboard.readText())
  handle(channel('clipboard', 'setText'), (_event, text) => {
    clipboard.writeText(String(text))
  })
}
