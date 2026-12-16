import { useEffect, useId } from 'react'

import { callRemote } from './renderer/remote.js'
import { UnavailabilityError } from './shared/errors.js'

/** Expo's `KeepAwakeEventState` values */
export const KeepAwakeEventState = {
  RELEASE: 'release',
} as const
export type KeepAwakeEventState = (typeof KeepAwakeEventState)[keyof typeof KeepAwakeEventState]

export type KeepAwakeOptions = {
  /** Accepted for compatibility, deactivation errors are always ignored by `useKeepAwake()` */
  suppressDeactivateWarnings?: boolean
}

export const ExpoKeepAwakeTag = 'ExpoKeepAwakeDefaultTag'

function getRemote() {
  return window.ReactNativeElectron?.keepAwake
}

/** Resolves to `true` if the window is attached with the `keepAwake` module */
export function isAvailableAsync(): Promise<boolean> {
  return Promise.resolve(getRemote() != null)
}

/** Prevents the display from sleeping until `deactivateKeepAwake()` is called with the same tag */
export function activateKeepAwakeAsync(tag: string = ExpoKeepAwakeTag): Promise<void> {
  return callRemote('keepAwake', 'activateKeepAwakeAsync', () => {
    const remote = getRemote()
    return remote == null
      ? Promise.reject(new Error('No handler registered'))
      : remote.activate(tag)
  })
}

/** @deprecated Use `activateKeepAwakeAsync()` */
export function activateKeepAwake(tag: string = ExpoKeepAwakeTag): Promise<void> {
  return activateKeepAwakeAsync(tag)
}

export function deactivateKeepAwake(tag: string = ExpoKeepAwakeTag): Promise<void> {
  return callRemote('keepAwake', 'deactivateKeepAwake', () => {
    const remote = getRemote()
    return remote == null
      ? Promise.reject(new Error('No handler registered'))
      : remote.deactivate(tag)
  })
}

/** Keeps the display awake while the component is mounted */
export function useKeepAwake(tag?: string, _options?: KeepAwakeOptions): void {
  const id = useId()
  const keepAwakeTag = tag ?? id
  useEffect(() => {
    activateKeepAwakeAsync(keepAwakeTag).catch((error: unknown) => {
      console.warn('react-native-electron: failed to keep the display awake', error)
    })
    return () => {
      deactivateKeepAwake(keepAwakeTag).catch(() => {})
    }
  }, [keepAwakeTag])
}

/** Unavailable: Electron does not notify when a power save blocker is released */
export function addListener(
  _tagOrListener: string | ((event: never) => void),
  _listener?: (event: never) => void,
): { remove(): void } {
  throw new UnavailabilityError('KeepAwake', 'addListener')
}
