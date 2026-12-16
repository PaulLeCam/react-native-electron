import type * as Expo from 'expo-print'

import * as Print from '../../src/print.js'
import type { NoMissingExports } from './parity.js'

export const print: Omit<typeof Expo, 'default'> = Print
export const names: NoMissingExports<typeof Expo, typeof Print> = true
export const orientation: Expo.OrientationType = Print.Orientation
