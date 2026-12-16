import {
  type BaseWindow,
  BaseWindow as BaseWindowClass,
  BrowserWindow,
  type View,
  type WebContents,
} from 'electron'

function hostsWebContents(view: View, webContents: WebContents): boolean {
  if ((view as { webContents?: WebContents }).webContents === webContents) {
    return true
  }
  return view.children.some((child) => hostsWebContents(child, webContents))
}

/** The window showing the webContents: its `BrowserWindow`, or the `BaseWindow` hosting its view */
export function findWindow(webContents: WebContents): BaseWindow | null {
  const browserWindow = BrowserWindow.fromWebContents(webContents)
  if (browserWindow != null) {
    return browserWindow
  }
  return (
    BaseWindowClass.getAllWindows().find((window) =>
      hostsWebContents(window.contentView, webContents),
    ) ?? null
  )
}
