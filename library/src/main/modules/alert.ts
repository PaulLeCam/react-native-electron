import { BrowserWindow, dialog } from 'electron'

import { channel } from '../../shared/channels.js'
import type { ShowAlertConfig } from '../../types.js'
import type { ModuleContext } from '../attach.js'

export function register({ handle }: ModuleContext): void {
  handle(channel('alert', 'show'), async (event, config) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    if (window == null) {
      return -1
    }
    const { message, detail, buttons, type, cancelId } = config as ShowAlertConfig
    const { response } = await dialog.showMessageBox(window, {
      message: String(message),
      detail: detail == null ? undefined : String(detail),
      buttons: Array.isArray(buttons) ? buttons.map(String) : undefined,
      type,
      cancelId: Number.isInteger(cancelId) ? cancelId : undefined,
    })
    return response
  })
}
