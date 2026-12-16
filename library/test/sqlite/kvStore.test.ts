import { existsSync, mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, test, vi } from 'vitest'

import { KVStore } from '../../src/main/sqlite/kvStore.js'

function setup() {
  const directory = join(mkdtempSync(join(tmpdir(), 'rne-kv-')), 'SQLite')
  const onChange = vi.fn()
  const store = new KVStore(directory, 'ExpoSQLiteStorage', onChange)
  return { directory, onChange, store }
}

describe('KVStore', () => {
  test("stores items with Expo's schema", () => {
    const { directory, store } = setup()
    expect(store.getItem('a')).toBeNull()
    store.setItem('b', '2')
    store.setItem('a', '1')
    store.setItem('a', '3')
    expect(store.getItem('a')).toBe('3')
    expect(store.getAllKeys().sort()).toEqual(['a', 'b'])
    expect(store.getLength()).toBe(2)
    expect(store.getKeyByIndex(5)).toBeNull()
    expect(store.getKeyByIndex(-1)).toBeNull()
    expect(store.removeItem('b')).toBe(true)
    expect(store.removeItem('b')).toBe(false)
    expect(store.clear()).toBe(true)
    expect(store.clear()).toBe(false)
    store.close()
    const db = new DatabaseSync(join(directory, 'ExpoSQLiteStorage'))
    expect(db.prepare('PRAGMA user_version').get()).toEqual({ user_version: 1 })
    expect(db.prepare("SELECT sql FROM sqlite_master WHERE name = 'storage'").get()).toEqual({
      sql: 'CREATE TABLE storage (key TEXT PRIMARY KEY NOT NULL, value TEXT)',
    })
    db.close()
  })

  test('reads without creating the database or its table', () => {
    const { directory, store } = setup()
    expect(store.getItem('a')).toBeNull()
    expect(store.getAllKeys()).toEqual([])
    expect(store.getLength()).toBe(0)
    expect(store.getKeyByIndex(0)).toBeNull()
    expect(existsSync(join(directory, 'ExpoSQLiteStorage'))).toBe(false)
    mkdirSync(directory, { recursive: true })
    const db = new DatabaseSync(join(directory, 'ExpoSQLiteStorage'))
    db.exec('CREATE TABLE notes (a)')
    expect(store.getItem('a')).toBeNull()
    expect(
      db.prepare("SELECT name FROM sqlite_master WHERE name = 'storage'").get(),
    ).toBeUndefined()
    db.close()
  })

  test('applies updater functions', () => {
    const { store } = setup()
    store.setItem('n', (previous) => String(Number(previous ?? 0) + 1))
    store.setItem('n', (previous) => String(Number(previous ?? 0) + 1))
    expect(store.getItem('n')).toBe('2')
  })

  test('reopens after close', () => {
    const { store } = setup()
    store.setItem('a', '1')
    store.close()
    expect(store.getItem('a')).toBe('1')
  })

  test('reports writes', () => {
    const { directory, onChange, store } = setup()
    store.getItem('a')
    expect(onChange).not.toHaveBeenCalled()
    store.setItem('a', '1')
    store.removeItem('missing')
    expect(onChange).toHaveBeenCalledOnce()
    expect(onChange).toHaveBeenCalledWith({
      databaseName: 'ExpoSQLiteStorage',
      databaseFilePath: join(directory, 'ExpoSQLiteStorage'),
      tableName: 'storage',
      rowId: -1,
    })
  })

  test('waits at most one second for a locked database', () => {
    const { directory, store } = setup()
    store.setItem('a', '1')
    const other = new DatabaseSync(join(directory, 'ExpoSQLiteStorage'))
    other.exec('BEGIN IMMEDIATE')
    const start = performance.now()
    expect(() => store.setItem('a', '2')).toThrow('database is locked')
    const elapsed = performance.now() - start
    expect(elapsed).toBeGreaterThanOrEqual(900)
    expect(elapsed).toBeLessThan(2000)
    other.exec('ROLLBACK')
    other.close()
  })

  test('rejects invalid keys', () => {
    const { store } = setup()
    expect(() => store.getItem(1 as unknown as string)).toThrow('Using number type for key')
  })
})
