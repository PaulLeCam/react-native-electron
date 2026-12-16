import type { IpcMainEvent, IpcMainInvokeEvent } from 'electron'

export type Origins = ReadonlyArray<string> | '*'

export function normalizeOrigin(url: string): string | null {
  try {
    const parsed = new URL(url)
    return `${parsed.protocol}//${parsed.host}`
  } catch {
    return null
  }
}

export function isAllowedURL(url: string, origins: Origins): boolean {
  if (origins === '*') {
    return true
  }
  const origin = normalizeOrigin(url)
  return origin != null && origins.some((allowed) => normalizeOrigin(allowed) === origin)
}

export function isAllowedSender(
  event: IpcMainEvent | IpcMainInvokeEvent,
  origins: Origins,
): boolean {
  const frame = event.senderFrame
  if (frame == null || frame.parent != null) {
    return false
  }
  return isAllowedURL(frame.url, origins)
}
