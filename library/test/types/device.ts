import type * as Expo from 'expo-device'

import * as Device from '../../src/device.js'
import type { NoMissingExports, SameEnum } from './parity.js'

export const device: Omit<
  typeof Expo,
  'default' | 'DeviceType' | 'deviceType' | 'getDeviceTypeAsync'
> = Device
export const names: NoMissingExports<typeof Expo, typeof Device> = true
export const enumDeviceType: SameEnum<typeof Expo.DeviceType, typeof Device.DeviceType> = true
