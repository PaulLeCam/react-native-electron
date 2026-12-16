import { afterEach, describe, expect, test, vi } from 'vitest'

async function load(getConstants: () => unknown) {
  vi.resetModules()
  vi.stubGlobal('window', { ReactNativeElectron: { application: { getConstants } } })
  return await import('../src/application.js')
}

describe('/application', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test('exposes name and version from main', async () => {
    const Application = await load(() => ({
      ok: true,
      value: { applicationName: 'My App', nativeApplicationVersion: '1.2.3' },
    }))
    expect(Application.applicationName).toBe('My App')
    expect(Application.nativeApplicationVersion).toBe('1.2.3')
    expect(Application.applicationId).toBeNull()
    expect(Application.nativeBuildVersion).toBeNull()
  })

  test('uses null constants when not attached', async () => {
    const Application = await load(() => undefined)
    expect(Application.applicationName).toBeNull()
    expect(Application.nativeApplicationVersion).toBeNull()
  })

  test('rejects unsupported async functions with ERR_UNAVAILABLE', async () => {
    const Application = await load(() => undefined)
    await expect(Application.getInstallationTimeAsync()).rejects.toMatchObject({
      code: 'ERR_UNAVAILABLE',
    })
    expect(() => Application.getAndroidId()).toThrow(
      expect.objectContaining({ code: 'ERR_UNAVAILABLE' }),
    )
  })
})
