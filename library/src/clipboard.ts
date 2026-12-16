import { callRemote } from './renderer/remote.js'
import { UnavailabilityError } from './shared/errors.js'
import type { ClipboardImage } from './types.js'

/** Expo's `ContentType` values */
export const ContentType = {
  PLAIN_TEXT: 'plain-text',
  HTML: 'html',
  IMAGE: 'image',
  URL: 'url',
} as const
export type ContentType = (typeof ContentType)[keyof typeof ContentType]

/** Expo's `StringFormat` values */
export const StringFormat = {
  PLAIN_TEXT: 'plainText',
  HTML: 'html',
} as const
export type StringFormat = (typeof StringFormat)[keyof typeof StringFormat]

/** `false`: the paste button is iOS only */
export const isPasteButtonAvailable: boolean = false

/** Renders nothing: the paste button is iOS only, as on web */
export function ClipboardPasteButton(_props: Record<string, unknown>): null {
  return null
}

export type { ClipboardImage }

export type GetStringOptions = {
  /** Returns the plain text if the clipboard has no HTML */
  preferredFormat?: StringFormat
}

export type SetStringOptions = {
  /** With `'html'`, also writes the text without tags as plain text */
  inputFormat?: StringFormat
}

export type GetImageOptions = {
  format: 'png' | 'jpeg'
  /** Between 0 and 1, defaults to 1 */
  jpegQuality?: number
}

function getRemote() {
  const remote = window.ReactNativeElectron?.clipboard
  if (remote == null) {
    throw new Error('No handler registered')
  }
  return remote
}

export function getStringAsync(options?: GetStringOptions): Promise<string> {
  return callRemote('clipboard', 'getStringAsync', () =>
    getRemote().getText(options?.preferredFormat ?? 'plainText'),
  )
}

export async function setStringAsync(text: string, options?: SetStringOptions): Promise<boolean> {
  await callRemote('clipboard', 'setStringAsync', () =>
    getRemote().setText(text, options?.inputFormat ?? 'plainText'),
  )
  return true
}

export function hasStringAsync(): Promise<boolean> {
  return callRemote('clipboard', 'hasStringAsync', () => getRemote().hasText())
}

/** Resolves with `null` if the clipboard has no image, `data` is a data URL */
export function getImageAsync(options: GetImageOptions): Promise<ClipboardImage | null> {
  return callRemote('clipboard', 'getImageAsync', () =>
    getRemote().getImage({ format: options.format, jpegQuality: options.jpegQuality }),
  )
}

/** Accepts base64 PNG or JPEG data, with or without a data URL prefix */
export function setImageAsync(base64Image: string, _options?: object): Promise<void> {
  return callRemote('clipboard', 'setImageAsync', () => getRemote().setImage(base64Image))
}

export function hasImageAsync(): Promise<boolean> {
  return callRemote('clipboard', 'hasImageAsync', () => getRemote().hasImage())
}

/** Unavailable: Electron has no URL clipboard format */
export function getUrlAsync(): Promise<string | null> {
  return Promise.reject(new UnavailabilityError('Clipboard', 'getUrlAsync'))
}

/** Unavailable: Electron has no URL clipboard format */
export function setUrlAsync(_url: string): Promise<void> {
  return Promise.reject(new UnavailabilityError('Clipboard', 'setUrlAsync'))
}

/** Unavailable: Electron has no URL clipboard format */
export function hasUrlAsync(): Promise<boolean> {
  return Promise.reject(new UnavailabilityError('Clipboard', 'hasUrlAsync'))
}

/** Unavailable: Electron does not notify clipboard changes */
export function addClipboardListener(_listener: (event: never) => void): { remove(): void } {
  throw new UnavailabilityError('Clipboard', 'addClipboardListener')
}

/** Unavailable: Electron does not notify clipboard changes */
export function removeClipboardListener(_subscription: { remove(): void }): void {
  throw new UnavailabilityError('Clipboard', 'removeClipboardListener')
}

// @react-native-clipboard/clipboard API

export function getString(): Promise<string> {
  return getStringAsync()
}

export async function setString(value: string): Promise<void> {
  await setStringAsync(value)
}

export function hasString(): Promise<boolean> {
  return hasStringAsync()
}

export const Clipboard: {
  getString: typeof getString
  setString: typeof setString
  hasString: typeof hasString
} = { getString, setString, hasString }

export default Clipboard
