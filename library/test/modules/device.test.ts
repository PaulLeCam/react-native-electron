import type { WebContents } from 'electron'
import { afterEach, describe, expect, test, vi } from 'vitest'

vi.mock('node:os', () => ({
  default: {
    arch: () => 'arm64',
    hostname: () => 'mac',
    totalmem: () => 17179869184,
    uptime: () => 12.5,
    version: () => 'Darwin Kernel Version 24.2.0',
  },
}))
vi.mock('electron', () => ({}))

const { createAttach } = await import('../../src/main/attach.js')
const { register } = await import('../../src/main/modules/device.js')
const { createFakeWebContents, createFrame } = await import('../helpers/electron.js')
const { createRegistry } = await import('../helpers/registry.js')

const frame = createFrame('file:///app/index.html')

function setup(platform: string) {
  vi.stubGlobal('process', { ...process, platform, getSystemVersion: () => '15.2' })
  const fake = createFakeWebContents()
  createAttach(createRegistry({ device: register }))(fake as unknown as WebContents, {
    origins: ['file://'],
    modules: { device: true },
  })
  return fake
}

describe('device module', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test('replies with the device constants', () => {
    const fake = setup('darwin')
    expect(fake.sendSync('rne:device:constants', frame)).toEqual({
      ok: true,
      value: {
        osName: 'Mac OS',
        osVersion: '15.2',
        osBuildId: 'Darwin Kernel Version 24.2.0',
        deviceName: 'mac',
        totalMemory: 17179869184,
        supportedCpuArchitectures: ['arm64'],
        brand: 'Apple',
        manufacturer: 'Apple',
      },
    })
  })

  test("maps platforms to Expo's OS names", () => {
    const windows = setup('win32').sendSync('rne:device:constants', frame) as {
      value: { osName: string; brand: string | null; manufacturer: string | null }
    }
    expect(windows.value).toMatchObject({ osName: 'Windows', brand: null, manufacturer: null })
    const linux = setup('linux').sendSync('rne:device:constants', frame) as {
      value: { osName: string }
    }
    expect(linux.value.osName).toBe('Linux')
  })

  test('returns the uptime in milliseconds', async () => {
    await expect(setup('darwin').invoke('rne:device:getUptime', frame)).resolves.toBe(12500)
  })
})
