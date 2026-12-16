import type * as Expo from 'expo-sqlite/kv-store'

import type * as KV from '../../src/sqlite-kv-store.js'
import type { NoMissingExports } from './parity.js'

export const names: NoMissingExports<typeof Expo, typeof KV> = true
export const storage: NoMissingExports<Expo.SQLiteStorage, KV.SQLiteStorage> = true
export const updater: Expo.SQLiteStorageSetItemUpdateFunction = (() =>
  '') as KV.SQLiteStorageSetItemUpdateFunction
