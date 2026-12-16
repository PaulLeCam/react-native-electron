import { BrowserWindow } from 'electron'

import { channel } from '../../shared/channels.js'
import type { AppStateStatus } from '../../types.js'
import type { ModuleContext } from '../attach.js'
import { isAllowedURL } from '../origins.js'

// Window events can come in sequence for a single change, such as blur then minimize
const COALESCE_DELAY = 50

const WINDOW_EVENTS = ['focus', 'blur', 'minimize', 'restore', 'show', 'hide'] as const

type WindowStateSource = Pick<BrowserWindow, 'isFocused' | 'isMinimized' | 'isVisible'>

export function getWindowState(window: WindowStateSource): AppStateStatus {
  if (window.isMinimized() || !window.isVisible()) {
    return 'background'
  }
  return window.isFocused() ? 'active' : 'inactive'
}

export function register({ handle, origins, webContents }: ModuleContext): void {
  const window = BrowserWindow.fromWebContents(webContents)

  handle(channel('appState', 'getState'), () =>
    window == null ? 'active' : getWindowState(window),
  )

  if (window == null) {
    return
  }

  let lastState = getWindowState(window)
  let timer: ReturnType<typeof setTimeout> | null = null
  const sendState = () => {
    timer = null
    const state = getWindowState(window)
    if (state === lastState) {
      return
    }
    lastState = state
    if (isAllowedURL(webContents.mainFrame.url, origins)) {
      webContents.send(channel('appState', 'change'), state)
    }
  }
  const onWindowEvent = () => {
    timer ??= setTimeout(sendState, COALESCE_DELAY)
  }

  for (const event of WINDOW_EVENTS) {
    window.on(event as 'focus', onWindowEvent)
  }
  webContents.once('destroyed', () => {
    if (timer != null) {
      clearTimeout(timer)
    }
    for (const event of WINDOW_EVENTS) {
      window.removeListener(event as 'focus', onWindowEvent)
    }
  })
}
