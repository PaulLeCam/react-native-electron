import { callRemote } from './renderer/remote.js'
import { UnavailabilityError } from './shared/errors.js'
import type { FilePrintResult, PageMargins } from './types.js'

export type { FilePrintResult, PageMargins }

export type OrientationType = {
  portrait: string
  landscape: string
}

/** Expo's `Orientation` values */
export const Orientation = {
  portrait: 'portrait',
  landscape: 'landscape',
} as const

export type PrintOptions = {
  /** An `http:` or `https:` URL of an HTML page */
  uri?: string
  /** Rendered with JavaScript disabled, local images must be inlined as data URLs */
  html?: string
  /** Page width in points, US Letter (612) by default */
  width?: number
  /** Page height in points, US Letter (792) by default */
  height?: number
  /** Ignored: iOS only */
  printerUrl?: string
  /** Ignored: iOS only */
  useMarkupFormatter?: boolean
  /** Ignored: iOS only */
  markupFormatterIOS?: string
  /** `Orientation.portrait` or `Orientation.landscape` */
  orientation?: OrientationType['portrait'] | OrientationType['landscape']
  /** Margins in points */
  margins?: PageMargins
}

export type FilePrintOptions = {
  /** Rendered with JavaScript disabled, local images must be inlined as data URLs */
  html?: string
  /** Ignored: iOS only */
  useMarkupFormatter?: boolean
  /** Page width in points, US Letter (612) by default */
  width?: number
  /** Page height in points, US Letter (792) by default */
  height?: number
  /** Margins in points */
  margins?: PageMargins
  /** Also resolve with the PDF as base64 */
  base64?: boolean
  /** Ignored: Android only */
  textZoom?: number
}

export type Printer = {
  name: string
  url: string
}

function getRemote() {
  return typeof window === 'undefined' ? undefined : window.ReactNativeElectron?.print
}

function missing(method: string): Error {
  return new Error(`No handler registered for rne:print:${method}`)
}

/**
 * Prints the current window without `html` or `uri`, otherwise renders the document in a hidden
 * window, through the system print dialog
 */
export function printAsync(options: PrintOptions): Promise<void> {
  const { uri, html, width, height, orientation, margins } = options
  return callRemote('print', 'printAsync', () => {
    const remote = getRemote()
    if (remote == null) {
      throw missing('print')
    }
    return remote.print(
      Object.fromEntries(
        Object.entries({ uri, html, width, height, orientation, margins }).filter(
          ([, value]) => value !== undefined,
        ),
      ),
    )
  })
}

/** Writes a PDF to the app's temp directory, deleting it is up to the app */
export function printToFileAsync(options: FilePrintOptions = {}): Promise<FilePrintResult> {
  const { html, width, height, margins, base64 } = options
  return callRemote('print', 'printToFileAsync', () => {
    const remote = getRemote()
    if (remote == null) {
      throw missing('printToFile')
    }
    return remote.printToFile(
      Object.fromEntries(
        Object.entries({ html, width, height, margins, base64 }).filter(
          ([, value]) => value !== undefined,
        ),
      ),
    )
  })
}

/** Unavailable: iOS only */
export function selectPrinterAsync(): Promise<Printer> {
  return Promise.reject(new UnavailabilityError('Print', 'selectPrinterAsync'))
}
