// Statements and helpers of the expo-sqlite kv-store (`Storage.ts` in expo-sqlite 58.0)

export const KV_DATABASE = 'ExpoSQLiteStorage'
export const KV_TABLE = 'storage'
export const KV_DATABASE_VERSION = 1

export const STATEMENT_GET = 'SELECT value FROM storage WHERE key = ?;'
export const STATEMENT_SET =
  'INSERT INTO storage (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value;'
export const STATEMENT_REMOVE = 'DELETE FROM storage WHERE key = ?;'
export const STATEMENT_GET_ALL_KEYS = 'SELECT key FROM storage;'
export const STATEMENT_CLEAR = 'DELETE FROM storage;'
export const STATEMENT_LENGTH = 'SELECT COUNT(*) as count FROM storage;'
export const STATEMENT_GET_KEY_BY_INDEX = 'SELECT key FROM storage LIMIT 1 OFFSET ?;'
export const MIGRATION_STATEMENT_0 =
  'CREATE TABLE IF NOT EXISTS storage (key TEXT PRIMARY KEY NOT NULL, value TEXT);'

export type SQLiteStorageSetItemUpdateFunction = (prevValue: string | null) => string

export function checkValidInput(...input: Array<unknown>): void {
  const [key, value] = input
  if (typeof key !== 'string') {
    throw new Error(
      `[SQLiteStorage] Using ${typeof key} type for key is not supported. Use string instead. Key passed: ${key}`,
    )
  }
  if (input.length > 1 && typeof value !== 'string' && typeof value !== 'function') {
    throw new Error(
      `[SQLiteStorage] Using ${typeof value} type for value is not supported. Use string instead. Key passed: ${key}. Value passed: ${value}`,
    )
  }
}

/** Offset of `getKeyByIndex()`, `null` for negative indexes */
export function normalizeStorageIndex(index: unknown): number | null {
  const value = Math.floor(Number(index))
  if (Object.is(value, -0) || !Number.isSafeInteger(value)) {
    // Chromium uses zero index when the index is out of bounds
    return 0
  }
  return value < 0 ? null : value
}

/** Deep merge of `mergeItem()`: objects are merged, arrays concatenated, other values replaced */
// biome-ignore lint/suspicious/noExplicitAny: parsed JSON values
export function mergeDeep(target: any, source: any): any {
  if (typeof target !== 'object' || target === null) {
    return source
  }
  if (typeof source !== 'object' || source === null) {
    return target
  }
  const output = { ...target }
  for (const key of Object.keys(source)) {
    if (Array.isArray(source[key])) {
      output[key] = (output[key] ?? []).concat(source[key])
    } else if (typeof source[key] === 'object') {
      output[key] = mergeDeep(target[key], source[key])
    } else {
      output[key] = source[key]
    }
  }
  return output
}

/** Merges JSON `value` into the JSON `previous` value */
export function mergeJSON(previous: string | null, value: string): string {
  if (previous == null) {
    return value
  }
  return JSON.stringify(mergeDeep(JSON.parse(previous), JSON.parse(value)))
}
