import { afterEach, describe, expect, test, vi } from 'vitest'

const remote = {
  getText: vi.fn((_format?: string) => Promise.resolve('text')),
  setText: vi.fn((_text: string, _format?: string) => Promise.resolve()),
  hasText: vi.fn(() => Promise.resolve(true)),
  getImage: vi.fn(() => Promise.resolve(null)),
  setImage: vi.fn((_data: string) => Promise.resolve()),
  hasImage: vi.fn(() => Promise.resolve(false)),
}

async function load() {
  vi.resetModules()
  vi.stubGlobal('window', { ReactNativeElectron: { clipboard: remote } })
  return await import('../src/clipboard.js')
}

describe('/clipboard', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test('setStringAsync resolves true', async () => {
    const Clipboard = await load()
    await expect(Clipboard.setStringAsync('a')).resolves.toBe(true)
    expect(remote.setText).toHaveBeenLastCalledWith('a', 'plainText')
  })

  test('passes the preferred format', async () => {
    const Clipboard = await load()
    await Clipboard.getStringAsync({ preferredFormat: 'html' as never })
    expect(remote.getText).toHaveBeenLastCalledWith('html')
  })

  test('community default export', async () => {
    const { default: Clipboard } = await load()
    await expect(Clipboard.getString()).resolves.toBe('text')
    await expect(Clipboard.hasString()).resolves.toBe(true)
  })

  test('URL functions are unavailable', async () => {
    const Clipboard = await load()
    await expect(Clipboard.getUrlAsync()).rejects.toMatchObject({ code: 'ERR_UNAVAILABLE' })
    expect(() => Clipboard.addClipboardListener(() => {})).toThrow(
      expect.objectContaining({ code: 'ERR_UNAVAILABLE' }),
    )
  })

  test('rejects with ERR_UNAVAILABLE when not attached', async () => {
    remote.hasImage.mockRejectedValueOnce(
      new Error('No handler registered for rne:clipboard:hasImage'),
    )
    const Clipboard = await load()
    await expect(Clipboard.hasImageAsync()).rejects.toMatchObject({ code: 'ERR_UNAVAILABLE' })
  })
})
