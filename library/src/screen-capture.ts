import { useEffect } from 'react'

import { callRemote } from './renderer/remote.js'
import { UnavailabilityError } from './shared/errors.js'
import { type PermissionResponse, PermissionStatus } from './shared/permissions.js'

export type { PermissionExpiration, PermissionResponse } from './shared/permissions.js'
export { PermissionStatus }

export type Subscription = { remove(): void }

const DEFAULT_KEY = 'default'

const GRANTED: PermissionResponse = {
  status: PermissionStatus.GRANTED,
  granted: true,
  canAskAgain: true,
  expires: 'never',
}

function getRemote() {
  return typeof window === 'undefined' ? undefined : window.ReactNativeElectron?.screenCapture
}

function unavailable(name: string): UnavailabilityError {
  return new UnavailabilityError('ScreenCapture', name)
}

/** `true` on macOS and Windows when the window is attached with the `screenCapture` module */
export async function isAvailableAsync(): Promise<boolean> {
  const remote = getRemote()
  if (remote == null) {
    return false
  }
  try {
    return await callRemote('screenCapture', 'isAvailableAsync', () => remote.isAvailable())
  } catch {
    return false
  }
}

/** Hides the window from screenshots and screen recordings until every key is allowed again */
export function preventScreenCaptureAsync(key: string = DEFAULT_KEY): Promise<void> {
  return callRemote('screenCapture', 'preventScreenCaptureAsync', () => {
    const remote = getRemote()
    if (remote == null) {
      throw unavailable('preventScreenCaptureAsync')
    }
    return remote.prevent(key)
  })
}

export function allowScreenCaptureAsync(key: string = DEFAULT_KEY): Promise<void> {
  return callRemote('screenCapture', 'allowScreenCaptureAsync', () => {
    const remote = getRemote()
    if (remote == null) {
      throw unavailable('allowScreenCaptureAsync')
    }
    return remote.allow(key)
  })
}

/** Prevents screen capture while the component is mounted */
export function usePreventScreenCapture(key: string = DEFAULT_KEY): void {
  useEffect(() => {
    preventScreenCaptureAsync(key)
    return () => {
      allowScreenCaptureAsync(key)
    }
  }, [key])
}

/** Unavailable: there is no app switcher preview to blur on desktop */
export function enableAppSwitcherProtectionAsync(_blurIntensity?: number): Promise<void> {
  return Promise.reject(unavailable('enableAppSwitcherProtectionAsync'))
}

/** Unavailable: there is no app switcher preview to blur on desktop */
export function disableAppSwitcherProtectionAsync(): Promise<void> {
  return Promise.reject(unavailable('disableAppSwitcherProtectionAsync'))
}

/** Unavailable: desktop systems do not notify apps of screenshots */
export function addScreenshotListener(_listener: () => void): Subscription {
  throw unavailable('addScreenshotListener')
}

/** Unavailable: desktop systems do not notify apps of screenshots */
export function removeScreenshotListener(_subscription: Subscription): void {
  throw unavailable('removeScreenshotListener')
}

/** Unavailable: desktop systems do not notify apps of screenshots */
export function useScreenshotListener(_listener: () => void): void {
  throw unavailable('useScreenshotListener')
}

/** Resolves granted: no permission is needed on desktop */
export function getPermissionsAsync(): Promise<PermissionResponse> {
  return Promise.resolve(GRANTED)
}

/** Resolves granted: no permission is needed on desktop */
export function requestPermissionsAsync(): Promise<PermissionResponse> {
  return Promise.resolve(GRANTED)
}

/** Returns granted permissions: no permission is needed on desktop */
export function usePermissions(
  _options?: object,
): [
  PermissionResponse | null,
  () => Promise<PermissionResponse>,
  () => Promise<PermissionResponse>,
] {
  return [GRANTED, requestPermissionsAsync, getPermissionsAsync]
}
