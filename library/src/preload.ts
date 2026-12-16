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
  device: {
    getConstants: () => ipcRenderer.sendSync(channel('device', 'constants')),
    getUptime: () => ipcRenderer.invoke(channel('device', 'getUptime')),
  },
  notifications: {
    schedule: (request) => ipcRenderer.invoke(channel('notifications', 'schedule'), request),
    cancelScheduled: (identifier) =>
      ipcRenderer.invoke(channel('notifications', 'cancelScheduled'), identifier),
    cancelAllScheduled: () => ipcRenderer.invoke(channel('notifications', 'cancelAllScheduled')),
    getAllScheduled: () => ipcRenderer.invoke(channel('notifications', 'getAllScheduled')),
    getPresented: () => ipcRenderer.invoke(channel('notifications', 'getPresented')),
    dismiss: (identifier) => ipcRenderer.invoke(channel('notifications', 'dismiss'), identifier),
    dismissAll: () => ipcRenderer.invoke(channel('notifications', 'dismissAll')),
    isSupported: () => ipcRenderer.invoke(channel('notifications', 'isSupported')),
    getBadgeCount: () => ipcRenderer.invoke(channel('notifications', 'getBadgeCount')),
    setBadgeCount: (count) => ipcRenderer.invoke(channel('notifications', 'setBadgeCount'), count),
    getLastResponse: () => ipcRenderer.invoke(channel('notifications', 'getLastResponse')),
    getLastResponseSync: () => ipcRenderer.sendSync(channel('notifications', 'lastResponse')),
    clearLastResponse: () => ipcRenderer.invoke(channel('notifications', 'clearLastResponse')),
    setHasHandler: (enabled) =>
      ipcRenderer.invoke(channel('notifications', 'setHasHandler'), enabled),
    handled: (requestId, behavior) =>
      ipcRenderer.invoke(channel('notifications', 'handled'), requestId, behavior),
    addListener(event, listener) {
      const handler = (_event: unknown, ...args: Array<unknown>) => {
        ;(listener as (...args: Array<unknown>) => void)(...args)
      }
      ipcRenderer.on(channel('notifications', event), handler)
      return () => {
        ipcRenderer.removeListener(channel('notifications', event), handler)
      }
    },
  },
  print: {
    print: (options) => ipcRenderer.invoke(channel('print', 'print'), options),
    printToFile: (options) => ipcRenderer.invoke(channel('print', 'printToFile'), options),
  },
  sqlite: {
    open: (name, options) => ipcRenderer.invoke(channel('sqlite', 'open'), name, options),
    close: (connection) => ipcRenderer.invoke(channel('sqlite', 'close'), connection),
    exec: (connection, source) => ipcRenderer.invoke(channel('sqlite', 'exec'), connection, source),
    run: (connection, source, params) =>
      ipcRenderer.invoke(channel('sqlite', 'run'), connection, source, params),
    getAll: (connection, source, params) =>
      ipcRenderer.invoke(channel('sqlite', 'getAll'), connection, source, params),
    getFirst: (connection, source, params) =>
      ipcRenderer.invoke(channel('sqlite', 'getFirst'), connection, source, params),
    prepare: (connection, source) =>
      ipcRenderer.invoke(channel('sqlite', 'prepare'), connection, source),
    execute: (connection, source, params, raw) =>
      ipcRenderer.invoke(channel('sqlite', 'execute'), connection, source, params, raw),
    statementExecute: (statement, params, raw) =>
      ipcRenderer.invoke(channel('sqlite', 'statementExecute'), statement, params, raw),
    columnNames: (statement) => ipcRenderer.invoke(channel('sqlite', 'columnNames'), statement),
    finalize: (statement) => ipcRenderer.invoke(channel('sqlite', 'finalize'), statement),
    isInTransaction: (connection) =>
      ipcRenderer.invoke(channel('sqlite', 'isInTransaction'), connection),
    deleteDatabase: (name) => ipcRenderer.invoke(channel('sqlite', 'deleteDatabase'), name),
    getConstants: () => ipcRenderer.sendSync(channel('sqlite', 'constants')),
    kvSync: (name, method, args) =>
      ipcRenderer.sendSync(channel('sqlite', 'kvSync'), name, method, args),
    addChangeListener(listener) {
      const handler = (_event: unknown, change: Parameters<typeof listener>[0]) => {
        listener(change)
      }
      ipcRenderer.on(channel('sqlite', 'change'), handler)
      return () => {
        ipcRenderer.removeListener(channel('sqlite', 'change'), handler)
      }
    },
  },
  screenCapture: {
    isAvailable: () => ipcRenderer.invoke(channel('screenCapture', 'isAvailable')),
    prevent: (key) => ipcRenderer.invoke(channel('screenCapture', 'prevent'), key),
    allow: (key) => ipcRenderer.invoke(channel('screenCapture', 'allow'), key),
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
