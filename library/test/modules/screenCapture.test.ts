import { EventEmitter } from 'node:events'
import type { WebContents } from 'electron'
import { afterEach, describe, expect, test, vi } from 'vitest'

const windows = vi.hoisted(() => new Map<unknown, unknown>())
vi.mock('../../src/main/window.js', () => ({
  findWindow: (webContents: unknown) => windows.get(webContents) ?? null,
}))
vi.mock('electron', () => ({}))

const { createAttach } = await import('../../src/main/attach.js')
const { register } = await import('../../src/main/modules/screenCapture.js')
const { createFakeWebContents, createFrame } = await import('../helpers/electron.js')
const { createRegistry } = await import('../helpers/registry.js')

const attach = createAttach(createRegistry({ screenCapture: register }))
const frame = createFrame('file:///app/index.html')

function createWindow() {
  const window = Object.assign(new EventEmitter(), {
    destroyed: false,
    isDestroyed: () => window.destroyed,
    setContentProtection: vi.fn(() => {
      if (window.destroyed) {
        throw new Error('Object has been destroyed')
      }
    }),
  })
  return window
}

function setup(window: unknown = createWindow()) {
  const fake = createFakeWebContents()
  if (window != null) {
    windows.set(fake, window)
  }
  attach(fake as unknown as WebContents, { origins: ['file://'], modules: { screenCapture: true } })
  const call = (method: string, ...args: Array<unknown>) =>
    fake.invoke(`rne:screenCapture:${method}`, frame, ...args)
  return { fake, call, window: window as ReturnType<typeof createWindow> }
}

describe('screenCapture module', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test('skips windows destroyed before their page', async () => {
    const { call, fake, window } = setup()
    await call('prevent', 'default')
    window.destroyed = true
    expect(() => fake.emit('destroyed')).not.toThrow()
  })

  test('protects until every key is allowed', async () => {
    const { call, window } = setup()
    await call('prevent', 'a')
    await call('prevent', 'b')
    await call('allow', 'a')
    expect(window.setContentProtection).toHaveBeenLastCalledWith(true)
    await call('allow', 'b')
    expect(window.setContentProtection).toHaveBeenLastCalledWith(false)
  })

  test('keeps the window protected while another view holds a key', async () => {
    const window = createWindow()
    const first = setup(window)
    const second = setup(window)
    await first.call('prevent', 'default')
    await second.call('prevent', 'default')
    first.fake.emit('did-navigate')
    expect(window.setContentProtection).not.toHaveBeenCalledWith(false)
    await second.call('allow', 'default')
    expect(window.setContentProtection).toHaveBeenLastCalledWith(false)
  })

  test('releases keys on navigation and destroy', async () => {
    const navigated = setup()
    await navigated.call('prevent', 'default')
    navigated.fake.emit('did-navigate')
    expect(navigated.window.setContentProtection).toHaveBeenLastCalledWith(false)
    const destroyed = setup()
    await destroyed.call('prevent', 'default')
    destroyed.fake.emit('destroyed')
    expect(destroyed.window.setContentProtection).toHaveBeenLastCalledWith(false)
  })

  test('reports unavailable on linux and without a window', async () => {
    vi.stubGlobal('process', { ...process, platform: 'darwin' })
    await expect(setup().call('isAvailable')).resolves.toBe(true)
    await expect(setup(null).call('isAvailable')).resolves.toBe(false)
    vi.stubGlobal('process', { ...process, platform: 'linux' })
    await expect(setup().call('isAvailable')).resolves.toBe(false)
  })
})
