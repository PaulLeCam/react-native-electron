import path from 'node:path'
import { app, BrowserWindow } from 'electron'
import { attach, handleDeepLinks } from 'react-native-electron/main'

let appWindow: BrowserWindow | null = null

const createWindow = () => {
  appWindow = new BrowserWindow({
    width: 800,
    height: 600,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
    },
  })

  attach(appWindow.webContents, {
    origins: [MAIN_WINDOW_VITE_DEV_SERVER_URL ?? 'file://'],
    modules: {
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
    },
  })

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
