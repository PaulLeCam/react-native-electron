import { DatabaseSync } from 'node:sqlite'
import { afterEach, describe, expect, type Mock, test, vi } from 'vitest'

/** A `SQLiteDatabase` on a real in-memory database, shared by its connections */
function createFakeDatabase(db: DatabaseSync, log: Array<string>) {
  const bind = (params: Array<unknown>) =>
    (params.length === 1 && Array.isArray(params[0]) ? params[0] : params) as Array<string>
  const database = {
    execAsync: async (source: string) => {
      log.push(source)
      db.exec(source)
    },
    runAsync: async (source: string, ...params: Array<unknown>) => {
      const { changes, lastInsertRowid } = db.prepare(source).run(...bind(params))
      return { changes: Number(changes), lastInsertRowId: Number(lastInsertRowid) }
    },
    getFirstAsync: async (source: string, ...params: Array<unknown>) =>
      db.prepare(source).get(...bind(params)) ?? null,
    getAllAsync: async (source: string, ...params: Array<unknown>) =>
      db.prepare(source).all(...bind(params)),
    closeAsync: vi.fn(async () => {}),
    withTransactionAsync: async (task: () => Promise<void>) => {
      db.exec('BEGIN')
      await task()
      db.exec('COMMIT')
    },
    withExclusiveTransactionAsync: async (task: (txn: unknown) => Promise<void>) => {
      log.push('exclusive')
      db.exec('BEGIN')
      try {
        await task(database)
        db.exec('COMMIT')
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    },
  }
  return database
}

const state = vi.hoisted(() => ({
  open: null as unknown as (...args: Array<unknown>) => Promise<unknown>,
}))

vi.mock('../src/sqlite.js', () => ({
  openDatabaseAsync: (...args: Array<unknown>) => state.open(...args),
}))

let db: DatabaseSync
let log: Array<string>
let kvSync: Mock<(name: string, method: string, args: Array<unknown>) => unknown>
let open: Mock<(...args: Array<unknown>) => Promise<unknown>>

async function load() {
  vi.resetModules()
  db = new DatabaseSync(':memory:')
  log = []
  const fake = createFakeDatabase(db, log)
  open = vi.fn(async () => fake)
  state.open = open
  kvSync = vi.fn((_name: string, method: string, _args: Array<unknown>) => ({
    ok: true,
    value: method === 'getItem' ? 'stored' : null,
  }))
  vi.stubGlobal('window', { ReactNativeElectron: { sqlite: { kvSync } } })
  return await import('../src/sqlite-kv-store.js')
}

describe('/sqlite-kv-store', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test('exports one default store', async () => {
    const KV = await load()
    expect(KV.default).toBe(KV.AsyncStorage)
    expect(KV.Storage).toBe(KV.AsyncStorage)
  })

  test('reads and writes through the database', async () => {
    const { Storage } = await load()
    await Storage.setItemAsync('a', '1')
    await Storage.setItem('b', '2')
    expect(open).toHaveBeenCalledOnce()
    expect(open).toHaveBeenCalledWith('ExpoSQLiteStorage')
    await expect(Storage.getItemAsync('a')).resolves.toBe('1')
    await expect(Storage.getAllKeys()).resolves.toEqual(['a', 'b'])
    await expect(Storage.getLengthAsync()).resolves.toBe(2)
    await expect(Storage.getKeyByIndexAsync(1)).resolves.toBe('b')
    await expect(Storage.removeItemAsync('a')).resolves.toBe(true)
    await expect(Storage.clearAsync()).resolves.toBe(true)
    expect(db.prepare('PRAGMA user_version').get()).toEqual({ user_version: 1 })
  })

  test('applies updater functions', async () => {
    const { Storage } = await load()
    await Storage.setItemAsync('n', (previous) => String(Number(previous ?? 0) + 1))
    await Storage.setItemAsync('n', (previous) => String(Number(previous ?? 0) + 1))
    await expect(Storage.getItemAsync('n')).resolves.toBe('2')
    expect(log.filter((entry) => entry === 'exclusive')).toHaveLength(2)
  })

  test('merges items like Expo', async () => {
    const { Storage } = await load()
    await Storage.mergeItem('k', JSON.stringify({ a: [1] }))
    await Storage.mergeItem('k', JSON.stringify({ a: [2], b: { c: 1 } }))
    expect(JSON.parse((await Storage.getItem('k')) ?? '')).toEqual({ a: [1, 2], b: { c: 1 } })
  })

  test('runs multiSet in one exclusive transaction', async () => {
    const { Storage } = await load()
    await Storage.multiSet([
      ['x', '1'],
      ['y', '2'],
    ])
    expect(log.filter((entry) => entry === 'exclusive')).toHaveLength(1)
    await expect(Storage.multiGet(['x', 'z'])).resolves.toEqual([
      ['x', '1'],
      ['z', null],
    ])
    await Storage.multiMerge([['x', '3']])
    await Storage.multiRemove(['x', 'y'])
    await expect(Storage.getAllKeys()).resolves.toEqual([])
  })

  test('rolls back multiSet on invalid values', async () => {
    const { Storage } = await load()
    await expect(
      Storage.multiSet([
        ['x', '1'],
        ['y', 2 as unknown as string],
      ]),
    ).rejects.toThrow('Using number type for value is not supported')
    await expect(Storage.getItem('x')).resolves.toBeNull()
  })

  test('reopens its database after the connection closed', async () => {
    const { Storage } = await load()
    await Storage.setItem('a', '1')
    const fake = await open.mock.results[0].value
    const getFirstAsync = fake.getFirstAsync
    fake.getFirstAsync = async () => {
      fake.getFirstAsync = getFirstAsync
      throw new Error('Database is closed')
    }
    await expect(Storage.getItem('a')).rejects.toThrow('Database is closed')
    await expect(Storage.getItem('a')).resolves.toBe('1')
    expect(open).toHaveBeenCalledTimes(2)
  })

  test('calls sync methods through kvSync', async () => {
    const { Storage, SQLiteStorage } = await load()
    expect(Storage.getItemSync('k')).toBe('stored')
    expect(kvSync).toHaveBeenLastCalledWith('ExpoSQLiteStorage', 'getItem', ['k'])
    new SQLiteStorage('other.db').setItemSync('k', 'v')
    expect(kvSync).toHaveBeenLastCalledWith('other.db', 'setItem', ['k', 'v'])
    Storage.setItemSync('k', (previous) => `${previous}!`)
    expect(kvSync).toHaveBeenLastCalledWith('ExpoSQLiteStorage', 'setItem', ['k', 'stored!'])
    expect(() => Storage.getItemSync(1 as unknown as string)).toThrow('Using number type for key')
  })

  test('rejects sync calls when the window is not attached', async () => {
    const { Storage } = await load()
    kvSync.mockReturnValueOnce(undefined)
    expect(() => Storage.getItemSync('k')).toThrow(
      expect.objectContaining({ code: 'ERR_UNAVAILABLE' }),
    )
  })
})
