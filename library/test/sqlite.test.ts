import { afterEach, describe, expect, test, vi } from 'vitest'

function createRemote() {
  let lastId = 0
  const changeListeners = new Set<(change: unknown) => void>()
  return {
    changeListeners,
    open: vi.fn(async (_name: string, _options: unknown) => ++lastId),
    close: vi.fn(async (_connection: number) => {}),
    exec: vi.fn(async (_connection: number, _source: string) => {}),
    run: vi.fn(async (_connection: number, _source: string, _params: unknown) => ({
      lastInsertRowId: 1,
      changes: 1,
    })),
    getAll: vi.fn(
      async (_connection: number, _source: string, _params: unknown): Promise<Array<unknown>> => [
        { a: 1 },
        { a: 2 },
      ],
    ),
    getFirst: vi.fn(async (_connection: number, _source: string, _params: unknown) => ({ a: 1 })),
    execute: vi.fn(
      async (_connection: number, _source: string, _params: unknown, _raw: boolean) => ({
        columns: ['a'],
        rows: [{ a: 1 }],
        lastInsertRowId: 0,
        changes: 0,
      }),
    ),
    prepare: vi.fn(async (_connection: number, _source: string) => 50),
    statementExecute: vi.fn(async (_statement: number, _params: unknown, raw: boolean) => ({
      columns: ['a'],
      rows: raw ? [[1], [2]] : [{ a: 1 }, { a: 2 }],
      lastInsertRowId: 3,
      changes: 1,
    })),
    columnNames: vi.fn(async (_statement: number) => ['a']),
    finalize: vi.fn(async (_statement: number) => {}),
    isInTransaction: vi.fn(async (_connection: number) => false),
    deleteDatabase: vi.fn(async (_name: string) => {}),
    getConstants: vi.fn(() => ({ ok: true, value: { defaultDatabaseDirectory: '/data/SQLite' } })),
    kvSync: vi.fn(),
    addChangeListener: vi.fn((listener: (change: unknown) => void) => {
      changeListeners.add(listener)
      return () => changeListeners.delete(listener)
    }),
  }
}

let remote: ReturnType<typeof createRemote>

async function load(attached = true) {
  vi.resetModules()
  remote = createRemote()
  vi.stubGlobal('window', attached ? { ReactNativeElectron: { sqlite: remote } } : {})
  return await import('../src/sqlite.js')
}

describe('/sqlite', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test('opens a database and runs queries', async () => {
    const SQLite = await load()
    const db = await SQLite.openDatabaseAsync('app.db', { enableChangeListener: true })
    expect(remote.open).toHaveBeenCalledWith('app.db', { enableChangeListener: true })
    expect(db.databasePath).toBe('/data/SQLite/app.db')
    await db.runAsync('INSERT INTO t VALUES (?, ?)', 1, 'a')
    await db.runAsync('INSERT INTO t VALUES (?, ?)', [2, 'b'])
    await db.runAsync('INSERT INTO t VALUES ($a)', { $a: 3 })
    await db.runAsync('INSERT INTO t VALUES (?)', new ArrayBuffer(2))
    await db.runAsync('DELETE FROM t')
    expect(remote.run.mock.calls.map(([, , params]) => params)).toEqual([
      [1, 'a'],
      [2, 'b'],
      { $a: 3 },
      [new Uint8Array(2)],
      [],
    ])
    await expect(db.getFirstAsync('SELECT a FROM t')).resolves.toEqual({ a: 1 })
    await expect(db.getAllAsync('SELECT a FROM t')).resolves.toEqual([{ a: 1 }, { a: 2 }])
    await db.execAsync('CREATE TABLE u (a)')
    expect(remote.exec).toHaveBeenCalledWith(1, 'CREATE TABLE u (a)')
    await db.closeAsync()
    expect(remote.close).toHaveBeenCalledWith(1)
  })

  test('iterates getEachAsync', async () => {
    const SQLite = await load()
    const db = await SQLite.openDatabaseAsync('app.db')
    const rows: Array<unknown> = []
    for await (const row of db.getEachAsync('SELECT a FROM t')) {
      rows.push(row)
    }
    expect(rows).toEqual([{ a: 1 }, { a: 2 }])
  })

  test('wraps withTransactionAsync in BEGIN and COMMIT', async () => {
    const SQLite = await load()
    const db = await SQLite.openDatabaseAsync('app.db')
    await db.withTransactionAsync(async () => {
      await db.runAsync('INSERT INTO t VALUES (1)')
    })
    expect(remote.exec.mock.calls.map(([, source]) => source)).toEqual(['BEGIN', 'COMMIT'])
  })

  test('rolls back when the task throws', async () => {
    const SQLite = await load()
    const db = await SQLite.openDatabaseAsync('app.db')
    const error = new Error('task failed')
    await expect(
      db.withTransactionAsync(async () => {
        throw error
      }),
    ).rejects.toBe(error)
    expect(remote.exec.mock.calls.map(([, source]) => source)).toEqual(['BEGIN', 'ROLLBACK'])
  })

  test('runs withExclusiveTransactionAsync on a new connection', async () => {
    const SQLite = await load()
    const db = await SQLite.openDatabaseAsync('app.db')
    await db.withExclusiveTransactionAsync(async (txn) => {
      await txn.runAsync('INSERT INTO t VALUES (1)')
    })
    expect(remote.open).toHaveBeenLastCalledWith('app.db', { useNewConnection: true })
    expect(remote.exec.mock.calls).toEqual([
      [2, 'BEGIN'],
      [2, 'COMMIT'],
    ])
    expect(remote.run.mock.calls[0][0]).toBe(2)
    expect(remote.close).toHaveBeenCalledWith(2)
  })

  test('prepares statements', async () => {
    const SQLite = await load()
    const db = await SQLite.openDatabaseAsync('app.db')
    const statement = await db.prepareAsync('SELECT a FROM t WHERE a > ?')
    const result = await statement.executeAsync<{ a: number }>(0)
    expect(remote.statementExecute).toHaveBeenLastCalledWith(50, [0], false)
    expect(result.lastInsertRowId).toBe(3)
    expect(result.changes).toBe(1)
    await expect(result.getFirstAsync()).resolves.toEqual({ a: 1 })
    await expect(result.getAllAsync()).resolves.toEqual([{ a: 1 }, { a: 2 }])
    const rows: Array<unknown> = []
    for await (const row of result) {
      rows.push(row)
    }
    expect(rows).toEqual([{ a: 1 }, { a: 2 }])
    const raw = await statement.executeForRawResultAsync({ $a: 0 })
    await expect(raw.getAllAsync()).resolves.toEqual([[1], [2]])
    await expect(statement.getColumnNamesAsync()).resolves.toEqual(['a'])
    await statement.finalizeAsync()
    expect(remote.finalize).toHaveBeenCalledWith(50)
  })

  test('closes databases and finalizes statements collected without being closed', async () => {
    const registries: Array<{
      cleanup: (held: unknown) => void
      unregister: ReturnType<typeof vi.fn>
      register: ReturnType<typeof vi.fn>
    }> = []
    class FakeRegistry {
      register = vi.fn()
      unregister = vi.fn()
      constructor(readonly cleanup: (held: unknown) => void) {
        registries.push(this)
      }
    }
    vi.stubGlobal('FinalizationRegistry', FakeRegistry)
    const SQLite = await load()
    const db = await SQLite.openDatabaseAsync('app.db')
    const statement = await db.prepareAsync('SELECT 1')
    const registered = registries.flatMap(({ register }) => register.mock.calls)
    expect(registered).toEqual([
      [db, db.nativeDatabase, db],
      [statement, 50, statement],
    ])
    const [databases, statements] = registries
    databases.cleanup(db.nativeDatabase)
    expect(remote.close).toHaveBeenCalledWith(db.nativeDatabase)
    statements.cleanup(50)
    expect(remote.finalize).toHaveBeenCalledWith(50)
    await statement.finalizeAsync()
    await db.closeAsync()
    expect(registries.flatMap(({ unregister }) => unregister.mock.calls)).toEqual([
      [db],
      [statement],
    ])
  })

  test('runs sql tagged templates', async () => {
    const SQLite = await load()
    const db = await SQLite.openDatabaseAsync('app.db')
    const id = 7
    await expect(db.sql`SELECT a FROM t WHERE id = ${id}`).resolves.toEqual([{ a: 1 }])
    expect(remote.execute).toHaveBeenLastCalledWith(1, 'SELECT a FROM t WHERE id = ?', [7], false)
    remote.execute.mockResolvedValueOnce({ columns: [], rows: [], lastInsertRowId: 4, changes: 1 })
    await expect(db.sql`DELETE FROM t`).resolves.toEqual({ lastInsertRowId: 4, changes: 1 })
    await expect(db.sql`SELECT a FROM t`.first()).resolves.toEqual({ a: 1 })
    expect(() => db.sql`SELECT a FROM t`.allSync()).toThrow(
      expect.objectContaining({ code: 'ERR_UNAVAILABLE' }),
    )
  })

  test('rejects sync functions and directory as unavailable', async () => {
    const SQLite = await load()
    const db = await SQLite.openDatabaseAsync('app.db')
    expect(() => db.execSync('SELECT 1')).toThrow(
      expect.objectContaining({ code: 'ERR_UNAVAILABLE' }),
    )
    expect(() => SQLite.openDatabaseSync('app.db')).toThrow(
      expect.objectContaining({ code: 'ERR_UNAVAILABLE' }),
    )
    await expect(SQLite.openDatabaseAsync('a.db', {}, '/tmp')).rejects.toMatchObject({
      code: 'ERR_UNAVAILABLE',
    })
    await expect(db.serializeAsync()).rejects.toMatchObject({ code: 'ERR_UNAVAILABLE' })
    await expect(db.loadExtensionAsync('x')).rejects.toMatchObject({ code: 'ERR_UNAVAILABLE' })
    await expect(db.createSessionAsync()).rejects.toMatchObject({ code: 'ERR_UNAVAILABLE' })
    expect(SQLite.bundledExtensions).toEqual({})
  })

  test('deletes databases', async () => {
    const SQLite = await load()
    await SQLite.deleteDatabaseAsync('app.db')
    expect(remote.deleteDatabase).toHaveBeenCalledWith('app.db')
  })

  test('subscribes to database changes', async () => {
    const SQLite = await load()
    const listener = vi.fn()
    const subscription = SQLite.addDatabaseChangeListener(listener)
    const change = { databaseName: 'app.db', databaseFilePath: '/x', tableName: 't', rowId: 1 }
    for (const remoteListener of remote.changeListeners) {
      remoteListener(change)
    }
    expect(listener).toHaveBeenCalledWith(change)
    subscription.remove()
    expect(remote.changeListeners.size).toBe(0)
  })

  test('reports the database directory', async () => {
    expect((await load()).defaultDatabaseDirectory).toBe('/data/SQLite')
    expect((await load(false)).defaultDatabaseDirectory).toBe('')
  })

  test('rejects when the window is not attached with sqlite', async () => {
    const SQLite = await load(false)
    await expect(SQLite.openDatabaseAsync('app.db')).rejects.toMatchObject({
      code: 'ERR_UNAVAILABLE',
    })
  })
})
