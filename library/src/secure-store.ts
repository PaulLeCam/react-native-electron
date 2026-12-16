import { callRemote } from './renderer/remote.js'
import { UnavailabilityError } from './shared/errors.js'

export type KeychainAccessibilityConstant = number

// Same values as expo-secure-store, accepted for compatibility and ignored
export const AFTER_FIRST_UNLOCK: KeychainAccessibilityConstant = 0
export const AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: KeychainAccessibilityConstant = 1
/** @deprecated Use an accessibility level that provides some user protection */
export const ALWAYS: KeychainAccessibilityConstant = 2
export const WHEN_PASSCODE_SET_THIS_DEVICE_ONLY: KeychainAccessibilityConstant = 3
/** @deprecated Use an accessibility level that provides some user protection */
export const ALWAYS_THIS_DEVICE_ONLY: KeychainAccessibilityConstant = 4
export const WHEN_UNLOCKED: KeychainAccessibilityConstant = 5
export const WHEN_UNLOCKED_THIS_DEVICE_ONLY: KeychainAccessibilityConstant = 6

export type SecureStoreOptions = {
  /** Scopes the keys, `default` if not set */
  keychainService?: string
  /** Unavailable: rejects with an `ERR_UNAVAILABLE` error if `true` */
  requireAuthentication?: boolean
  requireConfirmation?: boolean
  authenticationPrompt?: string
  keychainAccessible?: KeychainAccessibilityConstant
  accessGroup?: string
}

const KEY_PATTERN = /^[\w.-]+$/

function getRemote() {
  const remote = window.ReactNativeElectron?.secureStore
  if (remote == null) {
    throw new Error('No handler registered')
  }
  return remote
}

function getStorageKey(key: string, options: SecureStoreOptions | undefined): string {
  if (typeof key !== 'string' || !KEY_PATTERN.test(key)) {
    throw new Error('Invalid key')
  }
  if (options?.requireAuthentication) {
    throw new UnavailabilityError('SecureStore', 'requireAuthentication')
  }
  return `rne-secure-store:${options?.keychainService ?? 'default'}:${key}`
}

/** Resolves to `false` if the window is not attached or encryption is not available */
export async function isAvailableAsync(): Promise<boolean> {
  try {
    return await callRemote('secureStore', 'isAvailableAsync', () => getRemote().isAvailable())
  } catch {
    return false
  }
}

export async function getItemAsync(
  key: string,
  options?: SecureStoreOptions,
): Promise<string | null> {
  const storageKey = getStorageKey(key, options)
  const encrypted = localStorage.getItem(storageKey)
  if (encrypted == null) {
    return null
  }
  const decrypted = await callRemote('secureStore', 'getItemAsync', () =>
    getRemote().decrypt(encrypted),
  )
  if (decrypted.encrypted != null) {
    localStorage.setItem(storageKey, decrypted.encrypted)
  }
  return decrypted.value
}

export async function setItemAsync(
  key: string,
  value: string,
  options?: SecureStoreOptions,
): Promise<void> {
  const storageKey = getStorageKey(key, options)
  if (typeof value !== 'string') {
    throw new Error('Invalid value')
  }
  const encrypted = await callRemote('secureStore', 'setItemAsync', () =>
    getRemote().encrypt(value),
  )
  localStorage.setItem(storageKey, encrypted)
}

export async function deleteItemAsync(key: string, options?: SecureStoreOptions): Promise<void> {
  localStorage.removeItem(getStorageKey(key, options))
}

/** Unavailable: encryption happens in the main process */
export function getItem(_key: string, _options?: SecureStoreOptions): string | null {
  throw new UnavailabilityError('SecureStore', 'getItem')
}

/** Unavailable: encryption happens in the main process */
export function setItem(_key: string, _value: string, _options?: SecureStoreOptions): void {
  throw new UnavailabilityError('SecureStore', 'setItem')
}

export function canUseBiometricAuthentication(): boolean {
  return false
}
