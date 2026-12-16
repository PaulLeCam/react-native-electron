import { shell, type WebContents } from 'electron'

import { channel } from '../../shared/channels.js'
import { getURLFromArgv } from '../argv.js'
import type { ModuleContext } from '../attach.js'
import { isAllowedURL, type Origins } from '../origins.js'

const targets = new Map<WebContents, Origins>()
// Windows whose page has called getInitialURL(), so is ready to receive URL events
const readyTargets = new Set<WebContents>()
// URL that launched the app, returned by every getInitialURL() call like React Native
let launchURL: string | null = null
// URL received while no page was ready, returned once by the next getInitialURL() call
let pendingURL: string | null = null
let hasReadyTarget = false

export function sendOpenURL(url: string): void {
  for (const [webContents, origins] of targets) {
    if (isAllowedURL(webContents.mainFrame.url, origins)) {
      webContents.send(channel('linking', 'url'), url)
    }
  }
}

/**
 * Send the URL to the windows whose page has read the initial URL. If there is none, the URL is
 * the launch URL when no page has been ready yet, otherwise it is returned once by the next
 * getInitialURL() call
 */
export function receiveURL(url: string): void {
  let sent = false
  for (const webContents of readyTargets) {
    const origins = targets.get(webContents)
    if (origins != null && isAllowedURL(webContents.mainFrame.url, origins)) {
      webContents.send(channel('linking', 'url'), url)
      sent = true
    }
  }
  if (sent) {
    return
  }
  if (hasReadyTarget) {
    pendingURL = url
  } else {
    launchURL = url
  }
}

export function register({ handle, origins, webContents }: ModuleContext): void {
  targets.set(webContents, origins)
  webContents.on('did-navigate', () => {
    readyTargets.delete(webContents)
  })
  webContents.once('destroyed', () => {
    targets.delete(webContents)
    readyTargets.delete(webContents)
  })

  handle(channel('linking', 'getInitialURL'), () => {
    readyTargets.add(webContents)
    hasReadyTarget = true
    if (pendingURL != null) {
      const url = pendingURL
      pendingURL = null
      return url
    }
    launchURL ??= getURLFromArgv(process.argv)
    return launchURL
  })
  handle(channel('linking', 'openURL'), async (_event, url) => {
    await shell.openExternal(String(url))
  })
}
