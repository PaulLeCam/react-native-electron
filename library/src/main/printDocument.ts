import { randomUUID } from 'node:crypto'
import { type BaseWindow, BrowserWindow, type Session, session } from 'electron'

const PARTITION = 'rne-print'
const SCHEME = 'rne-print'
const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'data:', `${SCHEME}:`])

// HTML documents waiting for their window to request them, served once
const documents = new Map<string, string>()
// Windows whose main document was blocked for being a PDF
const blockedPDFs = new Set<number>()

// A stalled document or resource must not leave the call pending
const LOAD_TIMEOUT = 30_000

function getContentType(headers: Record<string, Array<string>> | undefined): string {
  for (const [name, values] of Object.entries(headers ?? {})) {
    if (name.toLowerCase() === 'content-type') {
      return values[0]?.split(';')[0]?.trim().toLowerCase() ?? ''
    }
  }
  return ''
}

// An in-memory session dedicated to printing: no access to local files
function getSession(): Session {
  const printSession = session.fromPartition(PARTITION)
  if (!printSession.protocol.isProtocolHandled(SCHEME)) {
    printSession.protocol.handle(SCHEME, (request) => {
      const id = new URL(request.url).pathname.slice(1)
      const html = documents.get(id)
      if (html == null) {
        return new Response(null, { status: 404 })
      }
      documents.delete(id)
      return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } })
    })
    // A document served as an attachment would open a save dialog
    printSession.on('will-download', (event) => {
      event.preventDefault()
    })
    printSession.webRequest.onBeforeRequest((details, callback) => {
      callback({ cancel: !ALLOWED_PROTOCOLS.has(new URL(details.url).protocol) })
    })
    printSession.webRequest.onHeadersReceived((details, callback) => {
      if (
        details.resourceType === 'mainFrame' &&
        getContentType(details.responseHeaders) === 'application/pdf'
      ) {
        blockedPDFs.add(details.webContentsId ?? -1)
        callback({ cancel: true })
      } else {
        callback({})
      }
    })
  }
  return printSession
}

function parseURL(value: string): string {
  try {
    const url = new URL(value)
    if (url.protocol === 'http:' || url.protocol === 'https:') {
      return url.href
    }
  } catch {}
  throw new TypeError('Invalid URI')
}

function withTimeout(load: Promise<void>): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error('Timed out loading the document'))
    }, LOAD_TIMEOUT)
  })
  return Promise.race([load, timeout]).finally(() => {
    clearTimeout(timer)
  })
}

/**
 * Loads an HTML document in a hidden window with JavaScript disabled and no access to local
 * files. The caller closes the window.
 */
export async function renderDocument(
  source: { html: string } | { url: string },
  parent: BaseWindow | null,
): Promise<BrowserWindow> {
  const url = 'url' in source ? parseURL(source.url) : null
  const window = new BrowserWindow({
    show: false,
    parent: parent ?? undefined,
    webPreferences: {
      session: getSession(),
      sandbox: true,
      javascript: false,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  })
  const { webContents } = window
  // Read before the window is destroyed: the webContents is unusable after
  const webContentsId = webContents.id
  webContents.on('will-navigate', (event) => {
    event.preventDefault()
  })
  webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  let id: string | null = null
  try {
    if (url == null) {
      id = randomUUID()
      documents.set(id, (source as { html: string }).html)
      await withTimeout(window.loadURL(`${SCHEME}://document/${id}`))
    } else {
      await withTimeout(window.loadURL(url))
    }
    return window
  } catch (error) {
    window.destroy()
    if (blockedPDFs.has(webContentsId)) {
      throw new Error('ERR_UNAVAILABLE: PDF documents cannot be printed')
    }
    throw error
  } finally {
    blockedPDFs.delete(webContentsId)
    if (id != null) {
      documents.delete(id)
    }
  }
}

/** Electron does not report page counts: counts the page objects of the PDF */
export function countPages(pdf: Buffer): number {
  return pdf.toString('latin1').match(/\/Type\s*\/Page(?![a-zA-Z])/g)?.length ?? 0
}
