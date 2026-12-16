import type { WebContents } from 'electron'
import { describe, expect, test, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  parent: { id: 'parent' },
  writeFile: vi.fn((_path: string, _data: Buffer) => Promise.resolve()),
  renderDocument: vi.fn(),
}))
vi.mock('electron', () => ({ app: { getPath: (name: string) => `/${name}` } }))
vi.mock('node:fs/promises', () => ({ writeFile: mocks.writeFile }))
vi.mock('../../src/main/window.js', () => ({ findWindow: () => mocks.parent }))
vi.mock('../../src/main/printDocument.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/main/printDocument.js')>()),
  renderDocument: mocks.renderDocument,
}))

const { createAttach } = await import('../../src/main/attach.js')
const { register } = await import('../../src/main/modules/print.js')
const { createFakeWebContents, createFrame } = await import('../helpers/electron.js')
const { createRegistry } = await import('../helpers/registry.js')

const attach = createAttach(createRegistry({ print: register }))
const frame = createFrame('file:///app/index.html')

type PrintCallback = (success: boolean, failureReason: string) => void

function setup(result: [boolean, string] = [true, '']) {
  const fake = Object.assign(createFakeWebContents(), {
    print: vi.fn((_options: unknown, callback: PrintCallback) => callback(...result)),
  })
  attach(fake as unknown as WebContents, { origins: ['file://'], modules: { print: true } })
  const print = (options: unknown) => fake.invoke('rne:print:print', frame, options)
  const printToFile = (options: unknown) => fake.invoke('rne:print:printToFile', frame, options)
  return { fake, print, printToFile }
}

const PDF = Buffer.from('<< /Type /Pages >> << /Type /Page >> << /Type /Page >>', 'latin1')

function createHiddenWindow(result: [boolean, string] = [true, '']) {
  return {
    destroy: vi.fn(),
    webContents: {
      print: vi.fn((_options: unknown, callback: PrintCallback) => callback(...result)),
      printToPDF: vi.fn((_options: unknown) => Promise.resolve(PDF)),
    },
  }
}

describe('print module', () => {
  test('prints the current window', async () => {
    const { fake, print } = setup()
    await expect(print({})).resolves.toBeUndefined()
    expect(fake.print).toHaveBeenCalledWith({ landscape: false }, expect.any(Function))
  })

  test('opens one print dialog at a time', async () => {
    const callbacks: Array<PrintCallback> = []
    const { fake, print } = setup()
    fake.print.mockImplementation((_options, callback) => {
      callbacks.push(callback)
    })
    const first = print({})
    const second = print({})
    await vi.waitFor(() => expect(fake.print).toHaveBeenCalledTimes(1))
    callbacks[0]?.(false, 'Print job canceled')
    await first
    await vi.waitFor(() => expect(fake.print).toHaveBeenCalledTimes(2))
    callbacks[1]?.(true, '')
    await expect(second).resolves.toBeUndefined()
  })

  test('rejects with the failure reason', async () => {
    await expect(setup([false, 'Print job failed']).print({})).rejects.toThrow('Print job failed')
  })

  test('resolves when the print dialog is cancelled', async () => {
    await expect(setup([false, 'Print job canceled']).print({})).resolves.toBeUndefined()
  })

  test('passes landscape orientation', async () => {
    const { fake, print } = setup()
    await print({ orientation: 'landscape' })
    expect(fake.print).toHaveBeenCalledWith({ landscape: true }, expect.any(Function))
  })

  test('converts size and margins from points', async () => {
    const { fake, print } = setup()
    await print({ width: 72, height: 144, margins: { top: 72, right: 36, bottom: 0, left: 18 } })
    expect(fake.print).toHaveBeenCalledWith(
      {
        landscape: false,
        pageSize: { width: 25400, height: 50800 },
        margins: { marginType: 'custom', top: 96, right: 48, bottom: 0, left: 24 },
      },
      expect.any(Function),
    )
  })

  test('rejects invalid options', async () => {
    const { fake, print } = setup()
    await expect(print({ width: 'wide', height: 10 })).rejects.toThrow('Invalid width')
    await expect(print({ html: 42 })).rejects.toThrow('Invalid html')
    expect(fake.print).not.toHaveBeenCalled()
  })

  test('prints html in a hidden window', async () => {
    const hidden = createHiddenWindow()
    mocks.renderDocument.mockResolvedValueOnce(hidden)
    const { fake, print } = setup()
    await print({ html: '<p>Hello</p>', orientation: 'landscape' })
    expect(mocks.renderDocument).toHaveBeenLastCalledWith({ html: '<p>Hello</p>' }, mocks.parent)
    expect(hidden.webContents.print).toHaveBeenCalledWith({ landscape: true }, expect.any(Function))
    expect(fake.print).not.toHaveBeenCalled()
    expect(hidden.destroy).toHaveBeenCalled()
  })

  test('prints a uri in a hidden window', async () => {
    const hidden = createHiddenWindow([false, 'Print job failed'])
    mocks.renderDocument.mockResolvedValueOnce(hidden)
    await expect(setup().print({ uri: 'https://example.com' })).rejects.toThrow('Print job failed')
    expect(mocks.renderDocument).toHaveBeenLastCalledWith(
      { url: 'https://example.com' },
      mocks.parent,
    )
    expect(hidden.destroy).toHaveBeenCalled()
  })

  test('printToFile writes a PDF to the temp directory', async () => {
    const hidden = createHiddenWindow()
    mocks.renderDocument.mockResolvedValueOnce(hidden)
    const result = (await setup().printToFile({ html: '<p>Hello</p>' })) as Record<string, unknown>
    expect(hidden.webContents.printToPDF).toHaveBeenCalledWith({
      pageSize: { width: 8.5, height: 11 },
      printBackground: true,
    })
    const path = mocks.writeFile.mock.lastCall?.[0] as string
    expect(path).toMatch(/^\/temp\/rne-print-[0-9a-f-]{36}\.pdf$/)
    expect(result).toEqual({ uri: `file://${path}`, numberOfPages: 2 })
    expect(hidden.destroy).toHaveBeenCalled()
  })

  test('printToFile converts margins and returns base64 when asked', async () => {
    const hidden = createHiddenWindow()
    mocks.renderDocument.mockResolvedValueOnce(hidden)
    const result = (await setup().printToFile({
      html: '<p>Hello</p>',
      width: 144,
      height: 72,
      margins: { top: 36, right: 72, bottom: 0, left: 18 },
      base64: true,
    })) as Record<string, unknown>
    expect(hidden.webContents.printToPDF).toHaveBeenCalledWith({
      pageSize: { width: 2, height: 1 },
      margins: { top: 0.5, right: 1, bottom: 0, left: 0.25 },
      printBackground: true,
    })
    expect(result.base64).toBe(PDF.toString('base64'))
  })

  test('printToFile closes the window on failure', async () => {
    const hidden = createHiddenWindow()
    hidden.webContents.printToPDF.mockRejectedValueOnce(new Error('failed'))
    mocks.renderDocument.mockResolvedValueOnce(hidden)
    await expect(setup().printToFile({ html: '<p>Hello</p>' })).rejects.toThrow('failed')
    expect(hidden.destroy).toHaveBeenCalled()
  })

  test('printToFile without html prints the current window', async () => {
    const { fake, printToFile } = setup()
    const printToPDF = vi.fn(() => Promise.resolve(PDF))
    Object.assign(fake, { printToPDF })
    mocks.renderDocument.mockClear()
    await printToFile({})
    expect(printToPDF).toHaveBeenCalled()
    expect(mocks.renderDocument).not.toHaveBeenCalled()
  })
})
