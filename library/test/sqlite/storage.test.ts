import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test, vi } from 'vitest'

const userData = mkdtempSync(join(tmpdir(), 'rne-storage-'))
vi.mock('electron', () => ({ app: { getPath: () => userData } }))

const { SQLiteStorage, Storage } = await import('../../src/main/sqlite/storage.js')
const { onDatabaseChange } = await import('../../src/main/sqlite/index.js')

describe('main SQLiteStorage', () => {
  test('exports Storage for ExpoSQLiteStorage', async () => {
    await Storage.setItemAsync('a', '1')
    expect(Storage.getItemSync('a')).toBe('1')
    const other = new SQLiteStorage('ExpoSQLiteStorage')
    await expect(other.getItem('a')).resolves.toBe('1')
    expect(join(userData, 'SQLite', 'ExpoSQLiteStorage')).toBeTruthy()
  })

  test('merges and sets many items', async () => {
    const storage = new SQLiteStorage('merge.db')
    await storage.setItem('k', JSON.stringify({ a: [1], b: 1 }))
    await storage.mergeItem('k', JSON.stringify({ a: [2], c: 3 }))
    expect(JSON.parse((await storage.getItem('k')) ?? '')).toEqual({ a: [1, 2], b: 1, c: 3 })
    await storage.multiSet([
      ['x', '1'],
      ['y', '2'],
    ])
    await expect(storage.multiGet(['x', 'y', 'z'])).resolves.toEqual([
      ['x', '1'],
      ['y', '2'],
      ['z', null],
    ])
    await storage.multiRemove(['x', 'y'])
    expect(storage.getLengthSync()).toBe(1)
  })

  test('notifies database changes', async () => {
    const listener = vi.fn()
    const remove = onDatabaseChange(listener)
    await Storage.setItemAsync('b', '2')
    remove()
    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({ databaseName: 'ExpoSQLiteStorage', tableName: 'storage' }),
      undefined,
    )
  })
})
