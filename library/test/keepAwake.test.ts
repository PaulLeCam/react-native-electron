import { afterEach, describe, expect, test, vi } from 'vitest'

const remote = {
  activate: vi.fn<(tag: string) => Promise<void>>(() => Promise.resolve()),
  deactivate: vi.fn<(tag: string) => Promise<void>>(() => Promise.resolve()),
}

async function load() {
  vi.resetModules()
  vi.stubGlobal('window', { ReactNativeElectron: { keepAwake: remote } })
  return await import('../src/keep-awake.js')
}

describe('/keep-awake', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    remote.activate.mockClear()
    remote.deactivate.mockClear()
  })

  test('uses the default tag', async () => {
    const KeepAwake = await load()
    await KeepAwake.activateKeepAwakeAsync()
    await KeepAwake.deactivateKeepAwake()
    expect(remote.activate).toHaveBeenCalledWith('ExpoKeepAwakeDefaultTag')
    expect(remote.deactivate).toHaveBeenCalledWith('ExpoKeepAwakeDefaultTag')
  })

  test('rejects with ERR_UNAVAILABLE when not attached', async () => {
    remote.activate.mockRejectedValueOnce(
      new Error('No handler registered for rne:keepAwake:activate'),
    )
    const KeepAwake = await load()
    await expect(KeepAwake.activateKeepAwakeAsync('a')).rejects.toMatchObject({
      code: 'ERR_UNAVAILABLE',
    })
  })

  test('reports availability', async () => {
    const KeepAwake = await load()
    await expect(KeepAwake.isAvailableAsync()).resolves.toBe(true)
  })

  test('reports unavailable when not attached', async () => {
    vi.resetModules()
    vi.stubGlobal('window', {})
    const KeepAwake = await import('../src/keep-awake.js')
    await expect(KeepAwake.isAvailableAsync()).resolves.toBe(false)
  })

  test('addListener is unavailable', async () => {
    const KeepAwake = await load()
    expect(() => KeepAwake.addListener(() => {})).toThrow(
      expect.objectContaining({ code: 'ERR_UNAVAILABLE' }),
    )
  })
})
