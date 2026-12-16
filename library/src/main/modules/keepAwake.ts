import { powerSaveBlocker } from 'electron'

import { channel } from '../../shared/channels.js'
import type { ModuleContext } from '../attach.js'

export function register({ handle, webContents }: ModuleContext): void {
  // Blocker ID per tag, for this window only
  const blockers = new Map<string, number>()

  function releaseAll(): void {
    for (const id of blockers.values()) {
      powerSaveBlocker.stop(id)
    }
    blockers.clear()
  }

  handle(channel('keepAwake', 'activate'), (_event, tag) => {
    const key = String(tag)
    if (!blockers.has(key)) {
      blockers.set(key, powerSaveBlocker.start('prevent-display-sleep'))
    }
  })
  handle(channel('keepAwake', 'deactivate'), (_event, tag) => {
    const key = String(tag)
    const id = blockers.get(key)
    if (id != null) {
      powerSaveBlocker.stop(id)
      blockers.delete(key)
    }
  })

  // The page that activated the blockers is gone: release them. Navigations are only handled once
  // committed, as prevented navigations, downloads and external protocols keep the page
  webContents.on('did-navigate', releaseAll)
  webContents.on('render-process-gone', releaseAll)
  webContents.once('destroyed', releaseAll)
}
