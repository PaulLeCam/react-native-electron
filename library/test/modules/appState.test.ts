import { EventEmitter } from 'node:events'
import type { WebContents } from 'electron'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

class FakeWindow extends EventEmitter {
  focused = true
  minimized = false
  visible = true
  isFocused() {
    return this.focused
  }
  isMinimized() {
    return this.minimized
  }
  isVisible() {
    return this.visible
  }
}

const windows = vi.hoisted(() => new Map<unknown, unknown>())
vi.mock('electron', () => ({
  BrowserWindow: { fromWebContents: (webContents: unknown) => windows.get(webContents) ?? null },
}))

const { createAttach } = await import('../../src/main/attach.js')
const { getWindowState, register } = await import('../../src/main/modules/appState.js')
const { createFakeWebContents, createFrame } = await import('../helpers/electron.js')
const { createRegistry } = await import('../helpers/registry.js')

const attach = createAttach(createRegistry({ appState: register }))

function setup(url?: string) {
  const fake = createFakeWebContents(url)
  const window = new FakeWindow()
  windows.set(fake, window)
  attach(fake as unknown as WebContents, { origins: ['file://'], modules: { appState: true } })
  return { fake, window }
}

describe('getWindowState()', () => {
  test('returns active when focused', () => {
    expect(getWindowState(new FakeWindow() as never)).toBe('active')
  })

  test('returns inactive when visible and unfocused', () => {
    const window = new FakeWindow()
    window.focused = false
    expect(getWindowState(window as never)).toBe('inactive')
  })

  test('returns background when minimized or hidden', () => {
    const minimized = new FakeWindow()
    minimized.minimized = true
    expect(getWindowState(minimized as never)).toBe('background')
    const hidden = new FakeWindow()
    hidden.visible = false
    expect(getWindowState(hidden as never)).toBe('background')
  })
})

describe('appState module', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  test('returns the current state', async () => {
    const { fake, window } = setup()
    window.focused = false
    await expect(
      fake.invoke('rne:appState:getState', createFrame('file:///app/index.html')),
    ).resolves.toBe('inactive')
  })

  test('emits each transition once', () => {
    const { fake, window } = setup()
    window.focused = false
    window.emit('blur')
    window.emit('blur')
    vi.runAllTimers()
    window.minimized = true
    window.emit('minimize')
    vi.runAllTimers()
    window.minimized = false
    window.emit('restore')
    vi.runAllTimers()
    window.focused = true
    window.emit('focus')
    vi.runAllTimers()
    expect(fake.sent).toEqual([
      ['rne:appState:change', 'inactive'],
      ['rne:appState:change', 'background'],
      ['rne:appState:change', 'inactive'],
      ['rne:appState:change', 'active'],
    ])
  })

  test('coalesces blur and minimize into one change', () => {
    const { fake, window } = setup()
    window.focused = false
    window.emit('blur')
    window.minimized = true
    window.emit('minimize')
    vi.runAllTimers()
    window.minimized = false
    window.emit('restore')
    window.focused = true
    window.emit('focus')
    vi.runAllTimers()
    expect(fake.sent).toEqual([
      ['rne:appState:change', 'background'],
      ['rne:appState:change', 'active'],
    ])
  })

  test('does not push to a non-allowed origin', () => {
    const { fake, window } = setup('https://example.com/')
    window.focused = false
    window.emit('blur')
    vi.runAllTimers()
    expect(fake.sent).toEqual([])
  })

  test('removes window listeners when destroyed', () => {
    const { fake, window } = setup()
    window.focused = false
    window.emit('blur')
    fake.emit('destroyed')
    vi.runAllTimers()
    expect(fake.sent).toEqual([])
    expect(window.listenerCount('blur')).toBe(0)
    expect(window.listenerCount('focus')).toBe(0)
  })
})
