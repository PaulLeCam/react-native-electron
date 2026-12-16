import { afterEach, describe, expect, test, vi } from 'vitest'

const effects = vi.hoisted(() => [] as Array<() => undefined | (() => void)>)
vi.mock('react', () => ({
  useEffect: (effect: () => undefined | (() => void)) => {
    effects.push(effect)
  },
}))

const remote = {
  isAvailable: vi.fn(() => Promise.resolve(true)),
  prevent: vi.fn((_key: string) => Promise.resolve()),
  allow: vi.fn((_key: string) => Promise.resolve()),
}

async function load(attached = true) {
  vi.resetModules()
  vi.stubGlobal('window', attached ? { ReactNativeElectron: { screenCapture: remote } } : {})
  return await import('../src/screen-capture.js')
}

describe('/screen-capture', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test("uses the 'default' key", async () => {
    const ScreenCapture = await load()
    await ScreenCapture.preventScreenCaptureAsync()
    expect(remote.prevent).toHaveBeenLastCalledWith('default')
    await ScreenCapture.allowScreenCaptureAsync('other')
    expect(remote.allow).toHaveBeenLastCalledWith('other')
  })

  test('usePreventScreenCapture prevents on mount and allows on unmount', async () => {
    const ScreenCapture = await load()
    effects.length = 0
    ScreenCapture.usePreventScreenCapture('hook')
    const cleanup = effects[0]?.()
    expect(remote.prevent).toHaveBeenLastCalledWith('hook')
    cleanup?.()
    expect(remote.allow).toHaveBeenLastCalledWith('hook')
  })

  test('resolves granted permissions', async () => {
    const ScreenCapture = await load()
    const granted = { status: 'granted', granted: true, canAskAgain: true, expires: 'never' }
    await expect(ScreenCapture.getPermissionsAsync()).resolves.toEqual(granted)
    await expect(ScreenCapture.requestPermissionsAsync()).resolves.toEqual(granted)
  })

  test('listeners and app switcher protection are unavailable', async () => {
    const ScreenCapture = await load()
    const unavailable = expect.objectContaining({ code: 'ERR_UNAVAILABLE' })
    expect(() => ScreenCapture.addScreenshotListener(() => {})).toThrow(unavailable)
    expect(() => ScreenCapture.removeScreenshotListener({ remove() {} })).toThrow(unavailable)
    expect(() => ScreenCapture.useScreenshotListener(() => {})).toThrow(unavailable)
    await expect(ScreenCapture.enableAppSwitcherProtectionAsync()).rejects.toEqual(unavailable)
    await expect(ScreenCapture.disableAppSwitcherProtectionAsync()).rejects.toEqual(unavailable)
  })

  test('isAvailableAsync resolves false when not attached', async () => {
    const ScreenCapture = await load(false)
    await expect(ScreenCapture.isAvailableAsync()).resolves.toBe(false)
    await expect(ScreenCapture.preventScreenCaptureAsync()).rejects.toMatchObject({
      code: 'ERR_UNAVAILABLE',
    })
  })
})
