import path from 'node:path'
import { app, BrowserWindow, type WebContents } from 'electron'
import { type AttachOptions, attach, handleDeepLinks } from 'react-native-electron/main'

let appWindow: BrowserWindow | null = null

const ORIGINS = [MAIN_WINDOW_VITE_DEV_SERVER_URL ?? 'file://']

const MODULES: AttachOptions['modules'] = {
  alert: true,
  appearance: true,
  application: true,
  appState: true,
  clipboard: true,
  device: true,
  keepAwake: true,
  linking: true,
  localization: true,
  notifications: true,
  print: true,
  screenCapture: true,
  secureStore: true,
  sqlite: { databases: ['example.db', 'ExpoSQLiteStorage'] },
}

/** Attaches `contents`, and lets its page open other windows of the app's own page */
const setUpContents = (contents: WebContents) => {
  attach(contents, { origins: ORIGINS, modules: MODULES })
  contents.setWindowOpenHandler(({ url }) => {
    if (url !== contents.getURL()) {
      return { action: 'deny' }
    }
    return {
      action: 'allow',
      overrideBrowserWindowOptions: {
        width: 800,
        height: 600,
        webPreferences: { preload: path.join(__dirname, 'preload.cjs') },
      },
    }
  })
  contents.on('did-create-window', (window) => {
    setUpContents(window.webContents)
  })
}

const createWindow = () => {
  appWindow = new BrowserWindow({
    width: 800,
    height: 600,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
    },
  })

  setUpContents(appWindow.webContents)

  appWindow.once('ready-to-show', () => {
    appWindow?.show()
  })

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    appWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL)
  } else {
    appWindow.loadFile(path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`))
  }
}

const gotTheLock = app.requestSingleInstanceLock()

if (!gotTheLock) {
  app.quit()
} else {
  handleDeepLinks(app)

  app.on('second-instance', () => {
    if (appWindow != null) {
      if (appWindow.isMinimized()) {
        appWindow.restore()
      }
      appWindow.focus()
    }
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit()
    }
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })

  app.whenReady().then(() => {
    createWindow()
  })
}
