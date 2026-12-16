/** Expo's `PermissionStatus` values */
export const PermissionStatus = {
  GRANTED: 'granted',
  UNDETERMINED: 'undetermined',
  DENIED: 'denied',
} as const
export type PermissionStatus = (typeof PermissionStatus)[keyof typeof PermissionStatus]

export type PermissionExpiration = 'never' | number

export type PermissionResponse = {
  status: PermissionStatus
  expires: PermissionExpiration
  granted: boolean
  canAskAgain: boolean
}
