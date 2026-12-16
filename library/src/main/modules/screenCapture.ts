import type { BaseWindow, WebContents } from 'electron'

import { channel } from '../../shared/channels.js'
import type { ModuleContext } from '../attach.js'
import { findWindow } from '../window.js'

// Keys held by each attached webContents, per window: several views can share a window
const windowKeys = new Map<BaseWindow, Map<WebContents, Set<string>>>()

function update(window: BaseWindow): void {
  if (window.isDestroyed()) {
    windowKeys.delete(window)
    return
  }
  const holders = windowKeys.get(window)
  const protect = holders != null && [...holders.values()].some((keys) => keys.size > 0)
  window.setContentProtection(protect)
  if (!protect) {
    windowKeys.delete(window)
  }
}

function getKeys(window: BaseWindow, webContents: WebContents): Set<string> {
  let holders = windowKeys.get(window)
  if (holders == null) {
    holders = new Map()
    windowKeys.set(window, holders)
  }
  let keys = holders.get(webContents)
  if (keys == null) {
    keys = new Set()
    holders.set(webContents, keys)
  }
  return keys
}

function isAvailable(window: BaseWindow | null): boolean {
  // Content protection has no effect on Linux
  return window != null && (process.platform === 'darwin' || process.platform === 'win32')
}

export function register({ handle, webContents }: ModuleContext): void {
  handle(channel('screenCapture', 'isAvailable'), () => isAvailable(findWindow(webContents)))
  handle(channel('screenCapture', 'prevent'), (_event, key) => {
    const window = findWindow(webContents)
    if (window != null) {
      getKeys(window, webContents).add(String(key))
      update(window)
    }
  })
  handle(channel('screenCapture', 'allow'), (_event, key) => {
    const window = findWindow(webContents)
    if (window != null) {
      windowKeys.get(window)?.get(webContents)?.delete(String(key))
      update(window)
    }
  })

  // The page holding the keys is gone: release them
  const releaseAll = () => {
    for (const [window, holders] of windowKeys) {
      if (holders.delete(webContents)) {
        update(window)
      }
    }
  }
  webContents.on('did-navigate', releaseAll)
  webContents.on('render-process-gone', releaseAll)
  webContents.once('destroyed', releaseAll)
}
