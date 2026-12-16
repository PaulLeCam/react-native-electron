import { describe, expect, test, vi } from 'vitest'

const electron = vi.hoisted(() => ({
  browserWindows: new Map<unknown, unknown>(),
  baseWindows: [] as Array<unknown>,
}))
vi.mock('electron', () => ({
  BrowserWindow: { fromWebContents: (wc: unknown) => electron.browserWindows.get(wc) ?? null },
  BaseWindow: { getAllWindows: () => electron.baseWindows },
}))

const { findWindow } = await import('../src/main/window.js')

describe('findWindow()', () => {
  test('finds a BrowserWindow', () => {
    const webContents = {}
    const window = {}
    electron.browserWindows.set(webContents, window)
    expect(findWindow(webContents as never)).toBe(window)
  })

  test('finds the BaseWindow hosting a WebContentsView', () => {
    const webContents = {}
    const view = { webContents, children: [] }
    const window = { contentView: { children: [{ children: [view] }] } }
    electron.baseWindows = [{ contentView: { children: [] } }, window]
    expect(findWindow(webContents as never)).toBe(window)
  })

  test('returns null without a window', () => {
    electron.baseWindows = []
    expect(findWindow({} as never)).toBeNull()
  })
})
