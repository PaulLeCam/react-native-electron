import {
  KV_DATABASE,
  mergeJSON,
  type SQLiteStorageSetItemUpdateFunction,
} from '../../shared/kvStore.js'
import { getKVStore } from './index.js'
import type { KVStore } from './kvStore.js'

/**
 * The expo-sqlite kv-store for the main process, on main's own connection: the same data as
 * `react-native-electron/sqlite-kv-store` in pages, without any grant
 */
export class SQLiteStorage {
  readonly #databaseName: string

  constructor(databaseName: string) {
    this.#databaseName = databaseName
  }

  get #store(): KVStore {
    return getKVStore(this.#databaseName)
  }

  async getItemAsync(key: string): Promise<string | null> {
    return this.getItemSync(key)
  }

  async setItemAsync(
    key: string,
    value: string | SQLiteStorageSetItemUpdateFunction,
  ): Promise<void> {
    this.setItemSync(key, value)
  }

  async removeItemAsync(key: string): Promise<boolean> {
    return this.removeItemSync(key)
  }

  async getAllKeysAsync(): Promise<Array<string>> {
    return this.getAllKeysSync()
  }

  async clearAsync(): Promise<boolean> {
    return this.clearSync()
  }

  async closeAsync(): Promise<void> {
    this.closeSync()
  }

  async getLengthAsync(): Promise<number> {
    return this.getLengthSync()
  }

  async getKeyByIndexAsync(index: number): Promise<string | null> {
    return this.getKeyByIndexSync(index)
  }

  getItemSync(key: string): string | null {
    return this.#store.getItem(key)
  }

  setItemSync(key: string, value: string | SQLiteStorageSetItemUpdateFunction): void {
    this.#store.setItem(key, value)
  }

  removeItemSync(key: string): boolean {
    return this.#store.removeItem(key)
  }

  getAllKeysSync(): Array<string> {
    return this.#store.getAllKeys()
  }

  clearSync(): boolean {
    return this.#store.clear()
  }

  closeSync(): void {
    this.#store.close()
  }

  getLengthSync(): number {
    return this.#store.getLength()
  }

  getKeyByIndexSync(index: number): string | null {
    return this.#store.getKeyByIndex(index)
  }

  async getItem(key: string): Promise<string | null> {
    return this.getItemSync(key)
  }

  async setItem(key: string, value: string | SQLiteStorageSetItemUpdateFunction): Promise<void> {
    this.setItemSync(key, value)
  }

  async removeItem(key: string): Promise<void> {
    this.removeItemSync(key)
  }

  async getAllKeys(): Promise<Array<string>> {
    return this.getAllKeysSync()
  }

  async clear(): Promise<void> {
    this.clearSync()
  }

  async close(): Promise<void> {
    this.closeSync()
  }

  async mergeItem(key: string, value: string): Promise<void> {
    this.setItemSync(key, (previous) => mergeJSON(previous, value))
  }

  async multiGet(keys: Array<string>): Promise<Array<[string, string | null]>> {
    return keys.map((key) => [key, this.getItemSync(key)])
  }

  async multiSet(keyValuePairs: Array<[string, string]>): Promise<void> {
    this.#transaction(() => {
      for (const [key, value] of keyValuePairs) {
        this.setItemSync(key, value)
      }
    })
  }

  async multiRemove(keys: Array<string>): Promise<void> {
    this.#transaction(() => {
      for (const key of keys) {
        this.removeItemSync(key)
      }
    })
  }

  async multiMerge(keyValuePairs: Array<[string, string]>): Promise<void> {
    this.#transaction(() => {
      for (const [key, value] of keyValuePairs) {
        this.setItemSync(key, mergeJSON(this.getItemSync(key), value))
      }
    })
  }

  #transaction(task: () => void): void {
    this.#store.transaction(task)
  }
}

/** The default kv-store, `AsyncStorage` and `Storage` of expo-sqlite/kv-store */
export const Storage: SQLiteStorage = new SQLiteStorage(KV_DATABASE)
