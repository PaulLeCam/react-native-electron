import { callRemoteSync } from './renderer/remoteSync.js'
import { UnavailabilityError } from './shared/errors.js'
import {
  checkValidInput,
  KV_DATABASE,
  KV_DATABASE_VERSION,
  MIGRATION_STATEMENT_0,
  mergeJSON,
  normalizeStorageIndex,
  type SQLiteStorageSetItemUpdateFunction,
  STATEMENT_CLEAR,
  STATEMENT_GET,
  STATEMENT_GET_ALL_KEYS,
  STATEMENT_GET_KEY_BY_INDEX,
  STATEMENT_LENGTH,
  STATEMENT_REMOVE,
  STATEMENT_SET,
} from './shared/kvStore.js'
import { openDatabaseAsync, type SQLiteDatabase } from './sqlite.js'
import type { KVSyncMethod } from './types.js'

export type { SQLiteStorageSetItemUpdateFunction }

function callSync<T>(databaseName: string, method: KVSyncMethod, args: Array<unknown>): T {
  const remote = typeof window === 'undefined' ? undefined : window.ReactNativeElectron?.sqlite
  if (remote == null) {
    throw new UnavailabilityError('SQLiteStorage', `${method}Sync`, 'enable "sqlite" in attach()')
  }
  return callRemoteSync('sqlite', `${method}Sync`, () =>
    remote.kvSync(databaseName, method, args),
  ) as T
}

async function migrate(db: SQLiteDatabase): Promise<void> {
  await db.withTransactionAsync(async () => {
    const result = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version')
    await db.execAsync(MIGRATION_STATEMENT_0)
    if ((result?.user_version ?? 0) < KV_DATABASE_VERSION) {
      await db.execAsync(`PRAGMA user_version = ${KV_DATABASE_VERSION}`)
    }
  })
}

/**
 * Key-value store of expo-sqlite in a database granted to the window: asynchronous methods use a
 * `react-native-electron/sqlite` connection of the page, synchronous ones a connection of the
 * main process
 */
export class SQLiteStorage {
  readonly #databaseName: string
  #db: Promise<SQLiteDatabase> | null = null

  constructor(databaseName: string) {
    this.#databaseName = databaseName
  }

  /** Runs `task` on the database, reopening it on the next call if its connection closed */
  async #run<T>(task: (db: SQLiteDatabase) => Promise<T>): Promise<T> {
    const opening = this.#getDbAsync()
    try {
      return await task(await opening)
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.includes('Database is closed') &&
        this.#db === opening
      ) {
        this.#db = null
      }
      throw error
    }
  }

  #getDbAsync(): Promise<SQLiteDatabase> {
    if (this.#db == null) {
      const db = openDatabaseAsync(this.#databaseName).then(async (database) => {
        await migrate(database)
        return database
      })
      this.#db = db
      db.catch(() => {
        if (this.#db === db) {
          this.#db = null
        }
      })
    }
    return this.#db
  }

  //#region Asynchronous API

  async getItemAsync(key: string): Promise<string | null> {
    checkValidInput(key)
    return this.#run(async (db) => {
      const result = await db.getFirstAsync<{ value: string }>(STATEMENT_GET, key)
      return result?.value ?? null
    })
  }

  async setItemAsync(
    key: string,
    value: string | SQLiteStorageSetItemUpdateFunction,
  ): Promise<void> {
    checkValidInput(key, value)
    return this.#run(async (db) => {
      if (typeof value === 'function') {
        await db.withExclusiveTransactionAsync(async (txn) => {
          const previous = await txn.getFirstAsync<{ value: string }>(STATEMENT_GET, key)
          const next = value(previous?.value ?? null)
          checkValidInput(key, next)
          await txn.runAsync(STATEMENT_SET, key, next)
        })
        return
      }
      await db.runAsync(STATEMENT_SET, key, value)
    })
  }

  async removeItemAsync(key: string): Promise<boolean> {
    checkValidInput(key)
    return this.#run(async (db) => {
      const result = await db.runAsync(STATEMENT_REMOVE, key)
      return result.changes > 0
    })
  }

  async getAllKeysAsync(): Promise<Array<string>> {
    return this.#run(async (db) => {
      const result = await db.getAllAsync<{ key: string }>(STATEMENT_GET_ALL_KEYS)
      return result.map(({ key }) => key)
    })
  }

  async clearAsync(): Promise<boolean> {
    return this.#run(async (db) => {
      const result = await db.runAsync(STATEMENT_CLEAR)
      return result.changes > 0
    })
  }

  async closeAsync(): Promise<void> {
    const db = this.#db
    this.#db = null
    if (db != null) {
      await (await db).closeAsync()
    }
  }

  async getLengthAsync(): Promise<number> {
    return this.#run(async (db) => {
      const result = await db.getFirstAsync<{ count: number }>(STATEMENT_LENGTH)
      return result?.count ?? 0
    })
  }

  async getKeyByIndexAsync(index: number): Promise<string | null> {
    return this.#run(async (db) => {
      const offset = normalizeStorageIndex(index)
      if (offset == null) {
        return null
      }
      const result = await db.getFirstAsync<{ key: string }>(STATEMENT_GET_KEY_BY_INDEX, offset)
      return result?.key ?? null
    })
  }

  //#endregion

  //#region Synchronous API, run by the main process

  getItemSync(key: string): string | null {
    checkValidInput(key)
    return callSync(this.#databaseName, 'getItem', [key])
  }

  /** An updater function reads and writes in two calls, not in one transaction */
  setItemSync(key: string, value: string | SQLiteStorageSetItemUpdateFunction): void {
    checkValidInput(key, value)
    const next = typeof value === 'function' ? value(this.getItemSync(key)) : value
    checkValidInput(key, next)
    callSync(this.#databaseName, 'setItem', [key, next])
  }

  removeItemSync(key: string): boolean {
    checkValidInput(key)
    return callSync(this.#databaseName, 'removeItem', [key])
  }

  getAllKeysSync(): Array<string> {
    return callSync(this.#databaseName, 'getAllKeys', [])
  }

  clearSync(): boolean {
    return callSync(this.#databaseName, 'clear', [])
  }

  /** Does nothing: the main process's connection is shared by every window and by main */
  closeSync(): void {}

  getLengthSync(): number {
    return callSync(this.#databaseName, 'getLength', [])
  }

  getKeyByIndexSync(index: number): string | null {
    return callSync(this.#databaseName, 'getKeyByIndex', [index])
  }

  //#endregion

  //#region react-native-async-storage compatible API

  async getItem(key: string): Promise<string | null> {
    return this.getItemAsync(key)
  }

  async setItem(key: string, value: string | SQLiteStorageSetItemUpdateFunction): Promise<void> {
    await this.setItemAsync(key, value)
  }

  async removeItem(key: string): Promise<void> {
    await this.removeItemAsync(key)
  }

  async getAllKeys(): Promise<Array<string>> {
    return this.getAllKeysAsync()
  }

  async clear(): Promise<void> {
    await this.clearAsync()
  }

  async mergeItem(key: string, value: string): Promise<void> {
    checkValidInput(key, value)
    await this.setItemAsync(key, (previous) => mergeJSON(previous, value))
  }

  async multiGet(keys: Array<string>): Promise<Array<[string, string | null]>> {
    return Promise.all(
      keys.map(async (key): Promise<[string, string | null]> => {
        checkValidInput(key)
        return [key, await this.getItemAsync(key)]
      }),
    )
  }

  async multiSet(keyValuePairs: Array<[string, string]>): Promise<void> {
    return this.#run(async (db) => {
      await db.withExclusiveTransactionAsync(async (txn) => {
        for (const [key, value] of keyValuePairs) {
          checkValidInput(key, value)
          await txn.runAsync(STATEMENT_SET, key, value)
        }
      })
    })
  }

  async multiRemove(keys: Array<string>): Promise<void> {
    return this.#run(async (db) => {
      await db.withExclusiveTransactionAsync(async (txn) => {
        for (const key of keys) {
          checkValidInput(key)
          await txn.runAsync(STATEMENT_REMOVE, key)
        }
      })
    })
  }

  async multiMerge(keyValuePairs: Array<[string, string]>): Promise<void> {
    return this.#run(async (db) => {
      await db.withExclusiveTransactionAsync(async (txn) => {
        for (const [key, value] of keyValuePairs) {
          checkValidInput(key, value)
          const previous = await txn.getFirstAsync<{ value: string }>(STATEMENT_GET, key)
          await txn.runAsync(STATEMENT_SET, key, mergeJSON(previous?.value ?? null, value))
        }
      })
    })
  }

  async close(): Promise<void> {
    await this.closeAsync()
  }

  //#endregion
}

/** The default store, in the `ExpoSQLiteStorage` database */
export const AsyncStorage: SQLiteStorage = new SQLiteStorage(KV_DATABASE)

export default AsyncStorage

/** Alias of `AsyncStorage` */
export const Storage: SQLiteStorage = AsyncStorage
