import type * as Expo from 'expo-secure-store'

import * as SecureStore from '../../src/secure-store.js'
import type { NoMissingExports } from './parity.js'

export const secureStore: Omit<typeof Expo, 'default'> = SecureStore

export const names: NoMissingExports<typeof Expo, typeof SecureStore> = true
