import type { EventEmitter } from 'node:events'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

type Handler = (request: Request) => Response | Promise<Response>
type BeforeRequest = (
  details: { url: string },
  callback: (response: { cancel: boolean }) => void,
) => void
type HeadersReceived = (
  details: {
    resourceType: string
    webContentsId: number
    responseHeaders?: Record<string, Array<string>>
  },
  callback: (response: { cancel?: boolean }) => void,
) => void

const electron = vi.hoisted(() => {
  const state = {
    handlers: new Map<string, Handler>(),
    beforeRequest: null as BeforeRequest | null,
    headersReceived: null as HeadersReceived | null,
    sessionEvents: new Map<string, (event: { preventDefault(): void }) => void>(),
    windows: [] as Array<{
      options: Record<string, unknown>
      loadURL: ReturnType<typeof import('vitest').vi.fn>
      webContents: EventEmitter & {
        id: number
        windowOpenHandler?: (details: unknown) => unknown
        setWindowOpenHandler(handler: (details: unknown) => unknown): void
      }
      destroy: ReturnType<typeof import('vitest').vi.fn>
    }>,
    load: null as null | ((url: string, id: number) => Promise<void>),
  }
  return state
})

vi.mock('electron', async () => {
  const { EventEmitter } = await import('node:events')
  const { vi } = await import('vitest')
  const session = {
    protocol: {
      isProtocolHandled: (scheme: string) => electron.handlers.has(scheme),
      handle: (scheme: string, handler: Handler) => electron.handlers.set(scheme, handler),
    },
    on: (event: string, listener: (event: { preventDefault(): void }) => void) => {
      electron.sessionEvents.set(event, listener)
    },
    webRequest: {
      onBeforeRequest: (listener: BeforeRequest) => {
        electron.beforeRequest = listener
      },
      onHeadersReceived: (listener: HeadersReceived) => {
        electron.headersReceived = listener
      },
    },
  }
  let nextId = 100
  class BrowserWindow {
    options: Record<string, unknown>
    webContents: EventEmitter & {
      id: number
      windowOpenHandler?: (details: unknown) => unknown
      setWindowOpenHandler(handler: (details: unknown) => unknown): void
    }
    loadURL = vi.fn((url: string) => electron.load?.(url, this.webContents.id) ?? Promise.resolve())
    destroy = vi.fn()
    constructor(options: Record<string, unknown>) {
      this.options = options
      const webContents = Object.assign(new EventEmitter(), {
        id: nextId++,
        windowOpenHandler: undefined as undefined | ((details: unknown) => unknown),
        setWindowOpenHandler(handler: (details: unknown) => unknown) {
          webContents.windowOpenHandler = handler
        },
      })
      this.webContents = webContents
      electron.windows.push(this)
    }
  }
  return {
    BrowserWindow,
    session: { fromPartition: vi.fn((_partition: string) => session) },
  }
})

const { session } = await import('electron')
const { countPages, renderDocument } = await import('../src/main/printDocument.js')

describe('renderDocument()', () => {
  beforeEach(() => {
    electron.windows = []
    electron.load = null
  })
  afterEach(() => {
    vi.clearAllMocks()
  })

  test('serves the html through the print protocol', async () => {
    const responses: Array<Response> = []
    electron.load = async (url) => {
      const handler = electron.handlers.get('rne-print') as Handler
      responses.push(await handler(new Request(url)), await handler(new Request(url)))
    }
    const window = await renderDocument({ html: '<p>Hello</p>' }, null)
    const url = electron.windows[0]?.loadURL.mock.calls[0]?.[0] as string
    expect(url).toMatch(/^rne-print:\/\/document\/[0-9a-f-]{36}$/)
    expect(window).toBe(electron.windows[0])
    expect(responses[0]?.headers.get('content-type')).toBe('text/html; charset=utf-8')
    await expect(responses[0]?.text()).resolves.toBe('<p>Hello</p>')
    expect(responses[1]?.status).toBe(404)
  })

  test('creates a locked-down window', async () => {
    const parent = {}
    await renderDocument({ html: '<p>Hello</p>' }, parent as never)
    expect(session.fromPartition).toHaveBeenCalledWith('rne-print')
    const options = electron.windows[0]?.options as {
      show: boolean
      parent: unknown
      webPreferences: Record<string, unknown>
    }
    expect(options.show).toBe(false)
    expect(options.parent).toBe(parent)
    expect(options.webPreferences).toMatchObject({
      sandbox: true,
      javascript: false,
      contextIsolation: true,
      nodeIntegration: false,
    })
    expect(options.webPreferences.session).toBe(session.fromPartition('rne-print'))
    expect(options.webPreferences.preload).toBeUndefined()
  })

  test('blocks requests other than http(s), data and documents', () => {
    const allowed = (url: string) => {
      let result: { cancel: boolean } | undefined
      electron.beforeRequest?.({ url }, (response) => {
        result = response
      })
      return result?.cancel === false
    }
    expect(allowed('file:///etc/hosts')).toBe(false)
    expect(allowed('ftp://host/x')).toBe(false)
    expect(allowed('https://example.com/a.png')).toBe(true)
    expect(allowed('http://example.com/a.png')).toBe(true)
    expect(allowed('data:image/png;base64,AAAA')).toBe(true)
    expect(allowed('rne-print://document/x')).toBe(true)
  })

  test('denies navigation and window.open', async () => {
    await renderDocument({ html: '<p>Hello</p>' }, null)
    const webContents = electron.windows[0]?.webContents
    const event = { preventDefault: vi.fn() }
    webContents?.emit('will-navigate', event)
    expect(event.preventDefault).toHaveBeenCalled()
    expect(webContents?.windowOpenHandler?.({})).toEqual({ action: 'deny' })
  })

  test('gives up loading after 30 seconds', async () => {
    vi.useFakeTimers()
    try {
      electron.load = () => new Promise(() => {})
      const rendered = renderDocument({ url: 'https://example.com/slow' }, null)
      const assertion = expect(rendered).rejects.toThrow('Timed out loading the document')
      await vi.advanceTimersByTimeAsync(30_000)
      await assertion
      expect(electron.windows[0]?.destroy).toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  test('cancels downloads', async () => {
    await renderDocument({ html: '<p>Hello</p>' }, null)
    const event = { preventDefault: vi.fn() }
    electron.sessionEvents.get('will-download')?.(event)
    expect(event.preventDefault).toHaveBeenCalled()
  })

  test('reports PDF documents once the window is destroyed', async () => {
    electron.load = (_url, id) => {
      const window = electron.windows[0]
      window?.destroy.mockImplementation(() => {
        Object.defineProperty(window.webContents, 'id', {
          get() {
            throw new Error('Object has been destroyed')
          },
        })
      })
      electron.headersReceived?.(
        {
          resourceType: 'mainFrame',
          webContentsId: id,
          responseHeaders: { 'Content-Type': ['application/pdf'] },
        },
        () => {},
      )
      return Promise.reject(new Error('ERR_BLOCKED_BY_CLIENT'))
    }
    await expect(renderDocument({ url: 'https://example.com/doc.pdf' }, null)).rejects.toThrow(
      'ERR_UNAVAILABLE: PDF documents cannot be printed',
    )
  })

  test('rejects non-http uris', async () => {
    await expect(renderDocument({ url: 'file:///etc/hosts' }, null)).rejects.toThrow('Invalid URI')
    await expect(renderDocument({ url: 'not a url' }, null)).rejects.toThrow('Invalid URI')
    expect(electron.windows).toHaveLength(0)
  })

  test('rejects PDF documents as unavailable and closes the window', async () => {
    electron.load = (_url, id) => {
      let cancelled = false
      electron.headersReceived?.(
        {
          resourceType: 'mainFrame',
          webContentsId: id,
          responseHeaders: { 'Content-Type': ['application/pdf'] },
        },
        (response) => {
          cancelled = response.cancel === true
        },
      )
      return cancelled ? Promise.reject(new Error('ERR_BLOCKED_BY_CLIENT')) : Promise.resolve()
    }
    await expect(renderDocument({ url: 'https://example.com/doc.pdf' }, null)).rejects.toThrow(
      'ERR_UNAVAILABLE: PDF documents cannot be printed',
    )
    expect(electron.windows[0]?.destroy).toHaveBeenCalled()
  })

  test('closes the window when loading fails', async () => {
    electron.load = () => Promise.reject(new Error('ERR_NAME_NOT_RESOLVED'))
    await expect(renderDocument({ url: 'https://nowhere.invalid' }, null)).rejects.toThrow(
      'ERR_NAME_NOT_RESOLVED',
    )
    expect(electron.windows[0]?.destroy).toHaveBeenCalled()
  })
})

describe('countPages()', () => {
  test('counts page objects', () => {
    const pdf = Buffer.from(
      '<< /Type /Pages /Count 2 >> << /Type /Page >> << /Type/Page /Parent 1 0 R >>',
      'latin1',
    )
    expect(countPages(pdf)).toBe(2)
  })
})
