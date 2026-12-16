import type { WebContents } from 'electron'
import { beforeEach, describe, expect, test, vi } from 'vitest'

const safeStorage = vi.hoisted(() => ({
  isAsyncEncryptionAvailable: vi.fn(() => Promise.resolve(true)),
  getSelectedStorageBackend: vi.fn(() => 'gnome_libsecret'),
  encryptStringAsync: vi.fn((value: string) => Promise.resolve(Buffer.from(`enc:${value}`))),
  decryptStringAsync: vi.fn((buffer: Buffer) =>
    Promise.resolve({ result: buffer.toString().replace(/^enc:/, ''), shouldReEncrypt: false }),
  ),
}))
vi.mock('electron', () => ({ safeStorage }))

const { createAttach } = await import('../../src/main/attach.js')
const { register } = await import('../../src/main/modules/secureStore.js')
const { createFakeWebContents, createFrame } = await import('../helpers/electron.js')
const { createRegistry } = await import('../helpers/registry.js')

const attach = createAttach(createRegistry({ secureStore: register }))
const frame = createFrame('file:///app/index.html')

function setup() {
  const fake = createFakeWebContents()
  attach(fake as unknown as WebContents, { origins: ['file://'], modules: { secureStore: true } })
  return (method: string, ...args: Array<unknown>) =>
    fake.invoke(`rne:secureStore:${method}`, frame, ...args)
}

describe('secureStore module', () => {
  beforeEach(() => {
    safeStorage.isAsyncEncryptionAvailable.mockResolvedValue(true)
    safeStorage.getSelectedStorageBackend.mockReturnValue('gnome_libsecret')
  })

  test('encrypts to base64 and decrypts back', async () => {
    const call = setup()
    const encrypted = await call('encrypt', 'secret')
    expect(encrypted).toBe(Buffer.from('enc:secret').toString('base64'))
    await expect(call('decrypt', encrypted)).resolves.toEqual({ value: 'secret' })
  })

  test('returns the value encrypted again when the key changed', async () => {
    safeStorage.decryptStringAsync.mockResolvedValueOnce({
      result: 'secret',
      shouldReEncrypt: true,
    })
    const call = setup()
    await expect(call('decrypt', 'b2xk')).resolves.toEqual({
      value: 'secret',
      encrypted: Buffer.from('enc:secret').toString('base64'),
    })
  })

  test('reports unavailable on basic_text backend', async () => {
    safeStorage.getSelectedStorageBackend.mockReturnValue('basic_text')
    const call = setup()
    await expect(call('isAvailable')).resolves.toBe(false)
    await expect(call('encrypt', 'secret')).rejects.toThrow('secure storage unavailable')
  })

  test('reports unavailable when encryption is not available', async () => {
    safeStorage.isAsyncEncryptionAvailable.mockResolvedValue(false)
    const call = setup()
    await expect(call('isAvailable')).resolves.toBe(false)
    await expect(call('decrypt', 'abc')).rejects.toThrow('secure storage unavailable')
  })

  test('rejects non-string values', async () => {
    const call = setup()
    await expect(call('encrypt', 42)).rejects.toThrow('Invalid value')
  })
})
