import { contextBridge, ipcRenderer } from 'electron'

import { channel } from './shared/channels.js'
import type { AppStateStatus, ReactNativeElectron } from './types.js'

const api: ReactNativeElectron = {
  platform: process.platform,
  alert: {
    show: (config) => ipcRenderer.invoke(channel('alert', 'show'), config),
  },
  appearance: {
    setThemeSource: (source) => ipcRenderer.invoke(channel('appearance', 'setThemeSource'), source),
  },
  application: {
    getConstants: () => ipcRenderer.sendSync(channel('application', 'constants')),
  },
  keepAwake: {
    activate: (tag) => ipcRenderer.invoke(channel('keepAwake', 'activate'), tag),
    deactivate: (tag) => ipcRenderer.invoke(channel('keepAwake', 'deactivate'), tag),
  },
  secureStore: {
    isAvailable: () => ipcRenderer.invoke(channel('secureStore', 'isAvailable')),
    encrypt: (value) => ipcRenderer.invoke(channel('secureStore', 'encrypt'), value),
    decrypt: (encrypted) => ipcRenderer.invoke(channel('secureStore', 'decrypt'), encrypted),
  },
  localization: {
    getSystemLanguages: () => ipcRenderer.sendSync(channel('localization', 'systemLanguages')),
  },
  appState: {
    getState: () => ipcRenderer.invoke(channel('appState', 'getState')),
    addChangeListener(listener) {
      const handler = (_event: unknown, state: AppStateStatus) => {
        listener(state)
      }
      ipcRenderer.on(channel('appState', 'change'), handler)
      return () => {
        ipcRenderer.removeListener(channel('appState', 'change'), handler)
      }
    },
  },
  clipboard: {
    getText: (format) => ipcRenderer.invoke(channel('clipboard', 'getText'), format),
    setText: (text, format) => ipcRenderer.invoke(channel('clipboard', 'setText'), text, format),
    hasText: () => ipcRenderer.invoke(channel('clipboard', 'hasText')),
    getImage: (options) => ipcRenderer.invoke(channel('clipboard', 'getImage'), options),
    setImage: (base64Image) => ipcRenderer.invoke(channel('clipboard', 'setImage'), base64Image),
    hasImage: () => ipcRenderer.invoke(channel('clipboard', 'hasImage')),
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
