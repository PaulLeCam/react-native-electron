import path from 'node:path'
import { app, BrowserWindow } from 'electron'
import { sendOpenURL } from 'react-native-electron/main'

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
  app.on('second-instance', (_event, argv) => {
    if (appWindow != null) {
      if (appWindow.isMinimized()) {
        appWindow.restore()
      }
      if (typeof argv[1] === 'string') {
        sendOpenURL(argv[1])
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
