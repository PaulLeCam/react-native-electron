import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

import {
  checkValidInput,
  KV_DATABASE_VERSION,
  KV_TABLE,
  MIGRATION_STATEMENT_0,
  normalizeStorageIndex,
  type SQLiteStorageSetItemUpdateFunction,
  STATEMENT_CLEAR,
  STATEMENT_GET,
  STATEMENT_GET_ALL_KEYS,
  STATEMENT_GET_KEY_BY_INDEX,
  STATEMENT_LENGTH,
  STATEMENT_REMOVE,
  STATEMENT_SET,
} from '../../shared/kvStore.js'
import type { DatabaseChange } from './protocol.js'

/** How long main waits for a write lock held by another connection */
const BUSY_TIMEOUT = 1000

const STATEMENT_HAS_TABLE = "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?"

/** A kv-store on a connection of the main process, opened on first use */
export class KVStore {
  readonly #directory: string
  readonly #name: string
  readonly #onChange: (change: DatabaseChange) => void
  #db: DatabaseSync | null = null

  constructor(directory: string, name: string, onChange: (change: DatabaseChange) => void) {
    this.#directory = directory
    this.#name = name
    this.#onChange = onChange
  }

  get #path(): string {
    return join(this.#directory, this.#name)
  }

  #getDb(): DatabaseSync {
    if (this.#db == null) {
      mkdirSync(this.#directory, { recursive: true })
      const db = new DatabaseSync(this.#path)
      try {
        db.exec(`PRAGMA busy_timeout = ${BUSY_TIMEOUT}`)
        db.exec('PRAGMA journal_mode = WAL')
        db.exec('BEGIN')
        try {
          const { user_version } = db.prepare('PRAGMA user_version').get() as {
            user_version: number
          }
          db.exec(MIGRATION_STATEMENT_0)
          if (user_version < KV_DATABASE_VERSION) {
            db.exec(`PRAGMA user_version = ${KV_DATABASE_VERSION}`)
          }
          db.exec('COMMIT')
        } catch (error) {
          db.exec('ROLLBACK')
          throw error
        }
      } catch (error) {
        db.close()
        throw error
      }
      this.#db = db
    }
    return this.#db
  }

  /** Reads with `task`, or returns `fallback` without creating the database or its table */
  #read<T>(fallback: T, task: (db: DatabaseSync) => T): T {
    if (this.#db == null) {
      if (!existsSync(this.#path)) {
        return fallback
      }
      const db = new DatabaseSync(this.#path, { readOnly: true })
      try {
        if (db.prepare(STATEMENT_HAS_TABLE).get(KV_TABLE) == null) {
          return fallback
        }
      } finally {
        db.close()
      }
    }
    return task(this.#getDb())
  }

  #write(source: string, ...params: Array<string | number>): number {
    const changes = Number(
      this.#getDb()
        .prepare(source)
        .run(...params).changes,
    )
    if (changes > 0) {
      this.#onChange({
        databaseName: this.#name,
        databaseFilePath: this.#path,
        tableName: KV_TABLE,
        rowId: -1,
      })
    }
    return changes
  }

  getItem(key: string): string | null {
    checkValidInput(key)
    const row = this.#read(undefined, (db) => db.prepare(STATEMENT_GET).get(key)) as
      | { value: string }
      | undefined
    return row?.value ?? null
  }

  setItem(key: string, value: string | SQLiteStorageSetItemUpdateFunction): void {
    checkValidInput(key, value)
    if (typeof value === 'string') {
      this.#write(STATEMENT_SET, key, value)
      return
    }
    this.transaction(() => {
      const next = value(this.getItem(key))
      checkValidInput(key, next)
      this.#write(STATEMENT_SET, key, next)
    })
  }

  /** Runs `task` in a write transaction, or in the current one */
  transaction(task: () => void): void {
    const db = this.#getDb()
    if (db.isTransaction) {
      task()
      return
    }
    db.exec('BEGIN IMMEDIATE')
    try {
      task()
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  removeItem(key: string): boolean {
    checkValidInput(key)
    return this.#write(STATEMENT_REMOVE, key) > 0
  }

  getAllKeys(): Array<string> {
    const rows = this.#read([], (db) => db.prepare(STATEMENT_GET_ALL_KEYS).all()) as Array<{
      key: string
    }>
    return rows.map(({ key }) => key)
  }

  clear(): boolean {
    return this.#write(STATEMENT_CLEAR) > 0
  }

  getLength(): number {
    const row = this.#read({ count: 0 }, (db) => db.prepare(STATEMENT_LENGTH).get()) as {
      count: number
    }
    return row.count
  }

  getKeyByIndex(index: number): string | null {
    const offset = normalizeStorageIndex(index)
    if (offset == null) {
      return null
    }
    const row = this.#read(undefined, (db) => db.prepare(STATEMENT_GET_KEY_BY_INDEX).get(offset)) as
      | { key: string }
      | undefined
    return row?.key ?? null
  }

  close(): void {
    this.#db?.close()
    this.#db = null
  }
}
