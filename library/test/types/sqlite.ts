import type * as Expo from 'expo-sqlite'

import * as SQLite from '../../src/sqlite.js'
import type { NoMissingExports } from './parity.js'

export const names: NoMissingExports<typeof Expo, typeof SQLite> = true
export const database: NoMissingExports<Expo.SQLiteDatabase, SQLite.SQLiteDatabase> = true
export const statement: NoMissingExports<Expo.SQLiteStatement, SQLite.SQLiteStatement> = true
export const result: NoMissingExports<
  Expo.SQLiteExecuteAsyncResult<unknown>,
  SQLite.SQLiteExecuteAsyncResult<unknown>
> = true
export const tagged: NoMissingExports<Expo.SQLiteTaggedQuery, SQLite.SQLiteTaggedQuery> = true

export const open: (...args: Parameters<typeof Expo.openDatabaseAsync>) => Promise<unknown> =
  SQLite.openDatabaseAsync
export const remove: typeof Expo.deleteDatabaseAsync = SQLite.deleteDatabaseAsync
export const listen: (listener: (event: Expo.DatabaseChangeEvent) => void) => { remove(): void } =
  SQLite.addDatabaseChangeListener
export const props: NoMissingExports<Expo.SQLiteProviderProps, SQLite.SQLiteProviderProps> = true
export const options: NoMissingExports<Expo.SQLiteOpenOptions, SQLite.SQLiteOpenOptions> = true
