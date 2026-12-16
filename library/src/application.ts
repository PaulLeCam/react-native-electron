import { callRemoteSync } from './renderer/remoteSync.js'
import { UnavailabilityError } from './shared/errors.js'
import type { ApplicationConstants } from './types.js'

/** Expo's `ApplicationReleaseType` values, for `getIosApplicationReleaseTypeAsync()` (unavailable) */
export const ApplicationReleaseType = {
  UNKNOWN: 0,
  SIMULATOR: 1,
  ENTERPRISE: 2,
  DEVELOPMENT: 3,
  AD_HOC: 4,
  APP_STORE: 5,
} as const
export type ApplicationReleaseType =
  (typeof ApplicationReleaseType)[keyof typeof ApplicationReleaseType]

function getConstants(): ApplicationConstants | null {
  const remote = typeof window === 'undefined' ? undefined : window.ReactNativeElectron?.application
  if (remote == null) {
    return null
  }
  try {
    return callRemoteSync('application', 'getConstants', () => remote.getConstants())
  } catch (error) {
    console.warn('react-native-electron: application constants are not available', error)
    return null
  }
}

const constants = getConstants()

function unavailable(name: string): UnavailabilityError {
  return new UnavailabilityError('Application', name)
}

/** The app version from `app.getVersion()`, or `null` if the window is not attached with `application` */
export const nativeApplicationVersion: string | null = constants?.nativeApplicationVersion ?? null
/** Always `null`: Electron has no build version */
export const nativeBuildVersion: string | null = null
/** The app name from `app.getName()`, or `null` if the window is not attached with `application` */
export const applicationName: string | null = constants?.applicationName ?? null
/** Always `null`: Electron has no application ID API */
export const applicationId: string | null = null

export function getAndroidId(): string {
  throw unavailable('getAndroidId')
}

export function getInstallReferrerAsync(): Promise<string> {
  return Promise.reject(unavailable('getInstallReferrerAsync'))
}

export function getIosIdForVendorAsync(): Promise<string | null> {
  return Promise.reject(unavailable('getIosIdForVendorAsync'))
}

export function getIosApplicationReleaseTypeAsync(): Promise<never> {
  return Promise.reject(unavailable('getIosApplicationReleaseTypeAsync'))
}

export function getAppleStoreEnvironmentAsync(): Promise<never> {
  return Promise.reject(unavailable('getAppleStoreEnvironmentAsync'))
}

export function getIosPushNotificationServiceEnvironmentAsync(): Promise<never> {
  return Promise.reject(unavailable('getIosPushNotificationServiceEnvironmentAsync'))
}

export function getInstallationTimeAsync(): Promise<Date> {
  return Promise.reject(unavailable('getInstallationTimeAsync'))
}

export function getLastUpdateTimeAsync(): Promise<Date> {
  return Promise.reject(unavailable('getLastUpdateTimeAsync'))
}
