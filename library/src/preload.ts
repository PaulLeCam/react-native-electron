import { contextBridge, ipcRenderer } from 'electron'

import { channel } from './shared/channels.js'
import type { ReactNativeElectron } from './types.js'

const api: ReactNativeElectron = {
  platform: process.platform,
  alert: {
    show: (config) => ipcRenderer.invoke(channel('alert', 'show'), config),
  },
  clipboard: {
    getText: () => ipcRenderer.invoke(channel('clipboard', 'getText')),
    setText: (text) => ipcRenderer.invoke(channel('clipboard', 'setText'), text),
  },
  linking: {
    addURLListener(listener) {
      const handler = (_event: unknown, url: string) => {
        listener(url)
      }
      ipcRenderer.on(channel('linking', 'url'), handler)
      return () => {
        ipcRenderer.removeListener(channel('linking', 'url'), handler)
      }
    },
    getInitialURL: () => ipcRenderer.invoke(channel('linking', 'getInitialURL')),
    openURL: (url) => ipcRenderer.invoke(channel('linking', 'openURL'), url),
  },
}

contextBridge.exposeInMainWorld('ReactNativeElectron', api)
