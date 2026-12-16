import { afterEach, describe, expect, test, vi } from 'vitest'

function createStorage() {
  const items = new Map<string, string>()
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => {
      items.set(key, value)
    },
    removeItem: (key: string) => {
      items.delete(key)
    },
  }
}

const remote = {
  isAvailable: vi.fn(() => Promise.resolve(true)),
  encrypt: vi.fn((value: string) => Promise.resolve(`enc(${[...value].reverse().join('')})`)),
  decrypt: vi.fn(
    (value: string): Promise<{ value: string; encrypted?: string }> =>
      Promise.resolve({ value: [...value.slice(4, -1)].reverse().join('') }),
  ),
}

async function load() {
  vi.resetModules()
  const storage = createStorage()
  vi.stubGlobal('window', { ReactNativeElectron: { secureStore: remote } })
  vi.stubGlobal('localStorage', storage)
  const SecureStore = await import('../src/secure-store.js')
  return { SecureStore, storage }
}

describe('/secure-store', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test('round-trips a value', async () => {
    const { SecureStore } = await load()
    await SecureStore.setItemAsync('token', 'secret')
    await expect(SecureStore.getItemAsync('token')).resolves.toBe('secret')
  })

  test('stores the value encrypted again when the key changed', async () => {
    const { SecureStore, storage } = await load()
    storage.setItem('rne-secure-store:default:token', 'old')
    remote.decrypt.mockResolvedValueOnce({ value: 'secret', encrypted: 'new' })
    await expect(SecureStore.getItemAsync('token')).resolves.toBe('secret')
    expect(storage.getItem('rne-secure-store:default:token')).toBe('new')
  })

  test('returns null for a missing key', async () => {
    const { SecureStore } = await load()
    await expect(SecureStore.getItemAsync('missing')).resolves.toBeNull()
  })

  test('deletes a value', async () => {
    const { SecureStore } = await load()
    await SecureStore.setItemAsync('token', 'secret')
    await SecureStore.deleteItemAsync('token')
    await expect(SecureStore.getItemAsync('token')).resolves.toBeNull()
  })

  test('scopes keys by keychainService', async () => {
    const { SecureStore } = await load()
    await SecureStore.setItemAsync('token', 'a', { keychainService: 'one' })
    await SecureStore.setItemAsync('token', 'b', { keychainService: 'two' })
    await expect(SecureStore.getItemAsync('token', { keychainService: 'one' })).resolves.toBe('a')
    await expect(SecureStore.getItemAsync('token')).resolves.toBeNull()
  })

  test('rejects invalid keys', async () => {
    const { SecureStore } = await load()
    await expect(SecureStore.setItemAsync('a b', 'x')).rejects.toThrow('Invalid key')
    await expect(SecureStore.getItemAsync('')).rejects.toThrow('Invalid key')
  })

  test('rejects invalid values', async () => {
    const { SecureStore } = await load()
    await expect(SecureStore.setItemAsync('key', 42 as never)).rejects.toThrow('Invalid value')
  })

  test('rejects requireAuthentication with ERR_UNAVAILABLE', async () => {
    const { SecureStore } = await load()
    await expect(
      SecureStore.setItemAsync('key', 'x', { requireAuthentication: true }),
    ).rejects.toMatchObject({ code: 'ERR_UNAVAILABLE' })
  })

  test('never stores plaintext', async () => {
    const { SecureStore, storage } = await load()
    await SecureStore.setItemAsync('token', 'secret')
    expect([...storage.items.values()].join()).not.toContain('secret')
  })

  test('sync functions are unavailable', async () => {
    const { SecureStore } = await load()
    expect(() => SecureStore.getItem('key')).toThrow(
      expect.objectContaining({ code: 'ERR_UNAVAILABLE' }),
    )
    expect(SecureStore.canUseBiometricAuthentication()).toBe(false)
  })

  test('isAvailableAsync resolves false when not attached', async () => {
    remote.isAvailable.mockRejectedValueOnce(new Error('No handler registered'))
    const { SecureStore } = await load()
    await expect(SecureStore.isAvailableAsync()).resolves.toBe(false)
  })
})
