import { afterEach, describe, expect, test, vi } from 'vitest'

const remote = {
  print: vi.fn((_options: unknown) => Promise.resolve()),
  printToFile: vi.fn((_options: unknown) =>
    Promise.resolve({ uri: 'file:///tmp/a.pdf', numberOfPages: 1 }),
  ),
}

async function load(attached = true) {
  vi.resetModules()
  vi.stubGlobal('window', attached ? { ReactNativeElectron: { print: remote } } : {})
  return await import('../src/print.js')
}

describe('/print', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test("exports Expo's orientation values", async () => {
    const Print = await load()
    expect(Print.Orientation).toEqual({ portrait: 'portrait', landscape: 'landscape' })
  })

  test('forwards only the supported print options', async () => {
    const Print = await load()
    await Print.printAsync({
      html: '<p>hi</p>',
      orientation: Print.Orientation.landscape,
      printerUrl: 'ipp://printer',
      markupFormatterIOS: '<p>x</p>',
      useMarkupFormatter: true,
    })
    expect(remote.print).toHaveBeenLastCalledWith({ html: '<p>hi</p>', orientation: 'landscape' })
  })

  test('forwards only the supported file options', async () => {
    const Print = await load()
    await expect(
      Print.printToFileAsync({ html: '<p>hi</p>', base64: true, textZoom: 2 }),
    ).resolves.toEqual({ uri: 'file:///tmp/a.pdf', numberOfPages: 1 })
    expect(remote.printToFile).toHaveBeenLastCalledWith({ html: '<p>hi</p>', base64: true })
  })

  test('selectPrinterAsync is unavailable', async () => {
    const Print = await load()
    await expect(Print.selectPrinterAsync()).rejects.toMatchObject({ code: 'ERR_UNAVAILABLE' })
  })

  test('rejects ERR_UNAVAILABLE when not attached', async () => {
    const Print = await load(false)
    await expect(Print.printAsync({})).rejects.toMatchObject({ code: 'ERR_UNAVAILABLE' })
    await expect(Print.printToFileAsync()).rejects.toMatchObject({ code: 'ERR_UNAVAILABLE' })
  })
})
