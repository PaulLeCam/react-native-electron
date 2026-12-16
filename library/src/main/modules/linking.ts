import { shell, type WebContents } from 'electron'

import { channel } from '../../shared/channels.js'
import { getURLFromArgv } from '../argv.js'
import type { ModuleContext } from '../attach.js'
import { isAllowedURL, type Origins } from '../origins.js'

const targets = new Map<WebContents, Origins>()

export function sendOpenURL(url: string): void {
  for (const [webContents, origins] of targets) {
    if (isAllowedURL(webContents.mainFrame.url, origins)) {
      webContents.send(channel('linking', 'url'), url)
    }
  }
}

export function register({ handle, origins, webContents }: ModuleContext): void {
  targets.set(webContents, origins)
  webContents.once('destroyed', () => {
    targets.delete(webContents)
  })

  handle(channel('linking', 'getInitialURL'), () => getURLFromArgv(process.argv))
  handle(channel('linking', 'openURL'), async (_event, url) => {
    await shell.openExternal(String(url))
  })
}
