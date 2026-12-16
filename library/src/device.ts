import { callRemote } from './renderer/remote.js'
import { callRemoteSync } from './renderer/remoteSync.js'
import { UnavailabilityError } from './shared/errors.js'
import type { DeviceConstants } from './types.js'

/** Expo's `DeviceType` values */
export const DeviceType = {
  UNKNOWN: 0,
  PHONE: 1,
  TABLET: 2,
  DESKTOP: 3,
  TV: 4,
} as const
export type DeviceType = (typeof DeviceType)[keyof typeof DeviceType]

function getRemote() {
  return typeof window === 'undefined' ? undefined : window.ReactNativeElectron?.device
}

function getConstants(): DeviceConstants | null {
  const remote = getRemote()
  if (remote == null) {
    return null
  }
  try {
    return callRemoteSync('device', 'getConstants', () => remote.getConstants())
  } catch (error) {
    console.warn('react-native-electron: device constants are not available', error)
    return null
  }
}

const constants = getConstants()

/** `true`: the app runs on a real device */
export const isDevice: boolean = true
/** `'Apple'` on macOS, otherwise `null` */
export const brand: string | null = constants?.brand ?? null
/** `'Apple'` on macOS, otherwise `null` */
export const manufacturer: string | null = constants?.manufacturer ?? null
/** Always `null`: Electron has no device model API */
export const modelId: string | null = null
/** Always `null`: Electron has no device model API */
export const modelName: string | null = null
/** Always `null`: Android only */
export const designName: string | null = null
/** Always `null`: Android only */
export const productName: string | null = null
/** `DeviceType.DESKTOP` when attached with the `device` module, otherwise `null` */
export const deviceType: DeviceType | null = constants == null ? null : DeviceType.DESKTOP
/** Always `null`: no year class on desktop */
export const deviceYearClass: number | null = null
/** Total memory in bytes */
export const totalMemory: number | null = constants?.totalMemory ?? null
/** The CPU architecture of the app process, such as `arm64` or `x64` */
export const supportedCpuArchitectures: Array<string> | null =
  constants?.supportedCpuArchitectures ?? null
/** `'Mac OS'`, `'Windows'` or `'Linux'`, the names of Expo's web implementation */
export const osName: string | null = constants?.osName ?? null
/** The OS version, such as `15.2` on macOS */
export const osVersion: string | null = constants?.osVersion ?? null
/** The OS build description from Node's `os.version()` */
export const osBuildId: string | null = constants?.osBuildId ?? null
/** Always `null`: Android only */
export const osInternalBuildId: string | null = null
/** Always `null`: Android only */
export const osBuildFingerprint: string | null = null
/** Always `null`: Android only */
export const platformApiLevel: number | null = null
/** The host name */
export const deviceName: string | null = constants?.deviceName ?? null

// The module is attached when the constants could be read
function attached<T>(method: string, value: T): Promise<T> {
  return constants == null
    ? Promise.reject(new UnavailabilityError('device', method, 'enable "device" in attach()'))
    : Promise.resolve(value)
}

export function getDeviceTypeAsync(): Promise<DeviceType> {
  return attached('getDeviceTypeAsync', DeviceType.DESKTOP)
}

/** Milliseconds since the system booted */
export function getUptimeAsync(): Promise<number> {
  const remote = getRemote()
  if (remote == null) {
    return attached('getUptimeAsync', 0)
  }
  return callRemote('device', 'getUptimeAsync', () => remote.getUptime())
}

/** `Number.MAX_SAFE_INTEGER`, like Expo on iOS: no per-app memory limit */
export function getMaxMemoryAsync(): Promise<number> {
  return attached('getMaxMemoryAsync', Number.MAX_SAFE_INTEGER)
}

export function isRootedExperimentalAsync(): Promise<boolean> {
  return attached('isRootedExperimentalAsync', false)
}

export function isSideLoadingEnabledAsync(): Promise<boolean> {
  return attached('isSideLoadingEnabledAsync', false)
}

export function getPlatformFeaturesAsync(): Promise<Array<string>> {
  return attached('getPlatformFeaturesAsync', [])
}

export function hasPlatformFeatureAsync(_feature: string): Promise<boolean> {
  return attached('hasPlatformFeatureAsync', false)
}
