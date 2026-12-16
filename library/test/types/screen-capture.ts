import type * as Expo from 'expo-screen-capture'

import * as ScreenCapture from '../../src/screen-capture.js'
import type { NoMissingExports, SameEnum } from './parity.js'

export const screenCapture: Pick<
  typeof Expo,
  | 'isAvailableAsync'
  | 'preventScreenCaptureAsync'
  | 'allowScreenCaptureAsync'
  | 'usePreventScreenCapture'
  | 'enableAppSwitcherProtectionAsync'
  | 'disableAppSwitcherProtectionAsync'
  | 'addScreenshotListener'
  | 'removeScreenshotListener'
  | 'useScreenshotListener'
> = ScreenCapture
export const names: NoMissingExports<typeof Expo, typeof ScreenCapture> = true
export const enumPermissionStatus: SameEnum<
  typeof Expo.PermissionStatus,
  typeof ScreenCapture.PermissionStatus
> = true
