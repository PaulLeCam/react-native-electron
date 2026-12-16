import { randomUUID } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  app,
  type PrintToPDFOptions,
  type WebContents,
  type WebContentsPrintOptions,
} from 'electron'

import { channel } from '../../shared/channels.js'
import type { FilePrintResult, PageMargins, PrintRequest } from '../../types.js'
import type { ModuleContext } from '../attach.js'
import { countPages, renderDocument } from '../printDocument.js'
import { findWindow } from '../window.js'

// Expo sizes are in points (1/72 inch), Electron's print() uses CSS pixels and microns
const PIXELS_PER_POINT = 96 / 72
const MICRONS_PER_POINT = 25400 / 72
const POINTS_PER_INCH = 72
// US Letter, Expo's default
const DEFAULT_WIDTH = 612
const DEFAULT_HEIGHT = 792

function toPrintMargins(margins: PageMargins): WebContentsPrintOptions['margins'] {
  return {
    marginType: 'custom',
    top: margins.top * PIXELS_PER_POINT,
    right: margins.right * PIXELS_PER_POINT,
    bottom: margins.bottom * PIXELS_PER_POINT,
    left: margins.left * PIXELS_PER_POINT,
  }
}

export function toPrintOptions(request: PrintRequest): WebContentsPrintOptions {
  const options: WebContentsPrintOptions = { landscape: request.orientation === 'landscape' }
  if (request.width != null && request.height != null) {
    options.pageSize = {
      width: request.width * MICRONS_PER_POINT,
      height: request.height * MICRONS_PER_POINT,
    }
  }
  if (request.margins != null) {
    options.margins = toPrintMargins(request.margins)
  }
  return options
}

/** Opens the system print dialog, resolves when it closes, also when cancelled */
export function printWebContents(webContents: WebContents, request: PrintRequest): Promise<void> {
  return new Promise((resolve, reject) => {
    webContents.print(toPrintOptions(request), (success, failureReason) => {
      if (success || failureReason === 'Print job canceled') {
        resolve()
      } else {
        reject(new Error(failureReason))
      }
    })
  })
}

function optionalNumber(value: unknown, name: string): number | undefined {
  if (value == null) {
    return undefined
  }
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new TypeError(`Invalid ${name}`)
  }
  return value
}

function optionalString(value: unknown, name: string): string | undefined {
  if (value == null) {
    return undefined
  }
  if (typeof value !== 'string') {
    throw new TypeError(`Invalid ${name}`)
  }
  return value
}

function parseMargins(value: unknown): PageMargins | undefined {
  if (value == null) {
    return undefined
  }
  const margins = value as Record<string, unknown>
  return {
    top: optionalNumber(margins.top, 'margins') ?? 0,
    right: optionalNumber(margins.right, 'margins') ?? 0,
    bottom: optionalNumber(margins.bottom, 'margins') ?? 0,
    left: optionalNumber(margins.left, 'margins') ?? 0,
  }
}

/** Validates options received from the renderer */
export function parseRequest(value: unknown): PrintRequest & { base64?: boolean } {
  const options = (value ?? {}) as Record<string, unknown>
  return {
    html: optionalString(options.html, 'html'),
    uri: optionalString(options.uri, 'uri'),
    width: optionalNumber(options.width, 'width'),
    height: optionalNumber(options.height, 'height'),
    orientation: options.orientation === 'landscape' ? 'landscape' : 'portrait',
    margins: parseMargins(options.margins),
    base64: options.base64 === true,
  }
}

function toPDFOptions(request: PrintRequest): PrintToPDFOptions {
  const options: PrintToPDFOptions = {
    pageSize: {
      width: (request.width ?? DEFAULT_WIDTH) / POINTS_PER_INCH,
      height: (request.height ?? DEFAULT_HEIGHT) / POINTS_PER_INCH,
    },
    printBackground: true,
  }
  if (request.margins != null) {
    options.margins = {
      top: request.margins.top / POINTS_PER_INCH,
      right: request.margins.right / POINTS_PER_INCH,
      bottom: request.margins.bottom / POINTS_PER_INCH,
      left: request.margins.left / POINTS_PER_INCH,
    }
  }
  return options
}

async function withDocument<T>(
  source: { html: string } | { url: string },
  webContents: WebContents,
  use: (document: WebContents) => Promise<T>,
): Promise<T> {
  const window = await renderDocument(source, findWindow(webContents))
  try {
    return await use(window.webContents)
  } finally {
    window.destroy()
  }
}

function print(webContents: WebContents, request: PrintRequest): Promise<void> {
  if (request.html != null) {
    return withDocument({ html: request.html }, webContents, (document) =>
      printWebContents(document, request),
    )
  }
  if (request.uri != null) {
    return withDocument({ url: request.uri }, webContents, (document) =>
      printWebContents(document, request),
    )
  }
  return printWebContents(webContents, request)
}

async function printToFile(
  webContents: WebContents,
  request: PrintRequest & { base64?: boolean },
): Promise<FilePrintResult> {
  const pdf =
    request.html == null
      ? await webContents.printToPDF(toPDFOptions(request))
      : await withDocument({ html: request.html }, webContents, (document) =>
          document.printToPDF(toPDFOptions(request)),
        )
  const path = join(app.getPath('temp'), `rne-print-${randomUUID()}.pdf`)
  await writeFile(path, pdf)
  const result: FilePrintResult = { uri: pathToFileURL(path).href, numberOfPages: countPages(pdf) }
  if (request.base64) {
    result.base64 = pdf.toString('base64')
  }
  return result
}

export function register({ handle, webContents }: ModuleContext): void {
  // A second print dialog cannot open while one is shown
  let printing: Promise<unknown> = Promise.resolve()
  handle(channel('print', 'print'), (_event, options) => {
    const request = parseRequest(options)
    const job = printing.then(() => print(webContents, request))
    printing = job.catch(() => {})
    return job
  })
  handle(channel('print', 'printToFile'), (_event, options) =>
    printToFile(webContents, parseRequest(options)),
  )
}
