import { afterEach, describe, expect, test, vi } from 'vitest'

const constants = {
  osName: 'Mac OS',
  osVersion: '15.2',
  osBuildId: 'Darwin Kernel Version 24.2.0',
  deviceName: 'mac',
  totalMemory: 17179869184,
  supportedCpuArchitectures: ['arm64'],
  brand: 'Apple',
  manufacturer: 'Apple',
}

async function load(attached: boolean) {
  vi.resetModules()
  vi.stubGlobal(
    'window',
    attached
      ? {
          ReactNativeElectron: {
            device: {
              getConstants: () => ({ ok: true, value: constants }),
              getUptime: () => Promise.resolve(12500),
            },
          },
        }
      : {},
  )
  return await import('../src/device.js')
}

describe('/device', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test('exposes the constants', async () => {
    const Device = await load(true)
    expect(Device.osName).toBe('Mac OS')
    expect(Device.osVersion).toBe('15.2')
    expect(Device.deviceName).toBe('mac')
    expect(Device.totalMemory).toBe(17179869184)
    expect(Device.supportedCpuArchitectures).toEqual(['arm64'])
    expect(Device.brand).toBe('Apple')
    expect(Device.deviceType).toBe(Device.DeviceType.DESKTOP)
    expect(Device.DeviceType.DESKTOP).toBe(3)
    expect(Device.isDevice).toBe(true)
    expect(Device.modelName).toBeNull()
    expect(Device.deviceYearClass).toBeNull()
  })

  test('constants are null when not attached, except isDevice', async () => {
    const Device = await load(false)
    expect(Device.osName).toBeNull()
    expect(Device.deviceType).toBeNull()
    expect(Device.totalMemory).toBeNull()
    expect(Device.isDevice).toBe(true)
  })

  test('resolves the async functions', async () => {
    const Device = await load(true)
    await expect(Device.getDeviceTypeAsync()).resolves.toBe(Device.DeviceType.DESKTOP)
    await expect(Device.getUptimeAsync()).resolves.toBe(12500)
    await expect(Device.getMaxMemoryAsync()).resolves.toBe(Number.MAX_SAFE_INTEGER)
    await expect(Device.isRootedExperimentalAsync()).resolves.toBe(false)
    await expect(Device.isSideLoadingEnabledAsync()).resolves.toBe(false)
    await expect(Device.getPlatformFeaturesAsync()).resolves.toEqual([])
    await expect(Device.hasPlatformFeatureAsync('x')).resolves.toBe(false)
  })

  test('async functions reject ERR_UNAVAILABLE when not attached', async () => {
    const Device = await load(false)
    for (const call of [
      Device.getDeviceTypeAsync,
      Device.getUptimeAsync,
      Device.getMaxMemoryAsync,
      Device.isRootedExperimentalAsync,
    ]) {
      await expect(call()).rejects.toMatchObject({ code: 'ERR_UNAVAILABLE' })
    }
  })
})
