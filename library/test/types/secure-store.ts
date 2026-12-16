import type * as Expo from 'expo-secure-store'

import * as SecureStore from '../../src/secure-store.js'

export const secureStore: Omit<typeof Expo, 'default'> = SecureStore
