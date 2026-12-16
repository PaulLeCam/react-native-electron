import type { WebContents } from 'electron'
import { beforeEach, describe, expect, test, vi } from 'vitest'

const electron = vi.hoisted(() => {
  class ClipboardItem {
    readonly items: Record<string, unknown>
    readonly types: Array<string>
    constructor(items: Record<string, unknown>) {
      this.items = items
      this.types = Object.keys(items)
    }
    getType(type: string) {
      const value = this.items[type]
      return Promise.resolve(typeof value === 'string' ? new Blob([value]) : value)
    }
  }
  const image = {
    isEmpty: vi.fn(() => false),
    getSize: vi.fn(() => ({ width: 2, height: 3 })),
    toPNG: vi.fn(() => Buffer.from('png')),
    toJPEG: vi.fn((_quality: number) => Buffer.from('jpeg')),
  }
  const state = { items: [] as Array<ClipboardItem> }
  return {
    ClipboardItem,
    image,
    state,
    clipboard: {
      readText: vi.fn(() => Promise.resolve('text')),
      writeText: vi.fn(() => Promise.resolve()),
      has: vi.fn((type: string) => Promise.resolve(type === 'text/plain')),
      read: vi.fn(() => Promise.resolve(state.items)),
      write: vi.fn((items: Array<ClipboardItem>) => {
        state.items = items
        return Promise.resolve()
      }),
    },
    nativeImage: {
      createFromBuffer: vi.fn((buffer: Buffer) => ({
        ...image,
        buffer,
        toPNG: () => buffer,
      })),
    },
  }
})
vi.mock('electron', () => ({
  ClipboardItem: electron.ClipboardItem,
  clipboard: electron.clipboard,
  nativeImage: electron.nativeImage,
}))

const { createAttach } = await import('../../src/main/attach.js')
const { register } = await import('../../src/main/modules/clipboard.js')
const { createFakeWebContents, createFrame } = await import('../helpers/electron.js')
const { createRegistry } = await import('../helpers/registry.js')

const attach = createAttach(createRegistry({ clipboard: register }))
const frame = createFrame('file:///app/index.html')

function setup() {
  const fake = createFakeWebContents()
  attach(fake as unknown as WebContents, { origins: ['file://'], modules: { clipboard: true } })
  return (method: string, ...args: Array<unknown>) =>
    fake.invoke(`rne:clipboard:${method}`, frame, ...args)
}

describe('clipboard module', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    electron.image.isEmpty.mockReturnValue(false)
    electron.state.items = [new electron.ClipboardItem({ 'image/png': new Blob(['png']) })]
  })

  test('returns null image when clipboard has no image', async () => {
    electron.state.items = [new electron.ClipboardItem({ 'text/plain': 'text' })]
    await expect(setup()('getImage', { format: 'png' })).resolves.toBeNull()
  })

  test('returns null image when clipboard image is empty', async () => {
    electron.image.isEmpty.mockReturnValue(true)
    await expect(setup()('getImage', { format: 'png' })).resolves.toBeNull()
  })

  test('returns jpeg data URL with size', async () => {
    const result = await setup()('getImage', { format: 'jpeg', jpegQuality: 0.5 })
    expect(result).toEqual({
      data: `data:image/jpeg;base64,${Buffer.from('jpeg').toString('base64')}`,
      size: { width: 2, height: 3 },
    })
    expect(electron.image.toJPEG).toHaveBeenCalledWith(50)
  })

  test('clamps the JPEG quality', async () => {
    const call = setup()
    await call('getImage', { format: 'jpeg', jpegQuality: 2 })
    await call('getImage', { format: 'jpeg', jpegQuality: -1 })
    await call('getImage', { format: 'jpeg', jpegQuality: 'high' })
    expect(electron.image.toJPEG.mock.calls).toEqual([[100], [0], [100]])
  })

  test('returns png data URL', async () => {
    const result = await setup()('getImage', { format: 'png' })
    expect(result).toMatchObject({ data: expect.stringMatching(/^data:image\/png;base64,/) })
  })

  test('sets an image from base64 or data URL', async () => {
    const call = setup()
    const base64 = Buffer.from('img').toString('base64')
    await call('setImage', base64)
    await call('setImage', `data:image/png;base64,${base64}`)
    const buffers = electron.nativeImage.createFromBuffer.mock.calls.map(([buffer]) =>
      buffer.toString(),
    )
    expect(buffers).toEqual(['img', 'img'])
    const [item] = electron.state.items
    expect(item.types).toEqual(['image/png'])
    await expect(item.getType('image/png').then((blob) => (blob as Blob).text())).resolves.toBe(
      'img',
    )
  })

  test('rejects invalid image data', async () => {
    electron.image.isEmpty.mockReturnValue(true)
    await expect(setup()('setImage', 'not-an-image')).rejects.toThrow('Invalid image')
  })

  test('reads and writes HTML', async () => {
    const call = setup()
    await expect(call('getText', 'html')).resolves.toBe('text')
    await call('setText', '<b>hi</b>', 'html')
    expect(electron.state.items[0].items).toEqual({ 'text/html': '<b>hi</b>', 'text/plain': 'hi' })
    await expect(call('getText', 'html')).resolves.toBe('<b>hi</b>')
  })

  test('removes the charset prefix added by macOS', async () => {
    electron.state.items = [
      new electron.ClipboardItem({ 'text/html': "<meta charset='utf-8'><b>hi</b>" }),
    ]
    await expect(setup()('getText', 'html')).resolves.toBe('<b>hi</b>')
  })

  test('reports available content', async () => {
    const call = setup()
    await expect(call('hasText')).resolves.toBe(true)
    await expect(call('hasImage')).resolves.toBe(true)
    electron.state.items = []
    await expect(call('hasImage')).resolves.toBe(false)
  })
})
