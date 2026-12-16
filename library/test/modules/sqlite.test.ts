import type { WebContents } from 'electron'
import { beforeEach, describe, expect, test, vi } from 'vitest'

import type { DatabaseChange, EngineRequest } from '../../src/main/sqlite/protocol.js'

const mocks = vi.hoisted(() => {
  const changeListeners = new Set<(change: unknown, connection?: number) => void>()
  const stopListeners = new Set<() => void>()
  let lastId = 100
  const request = vi.fn(async (request: { op: string }) => {
    if (request.op === 'open' || request.op === 'prepare') {
      return ++lastId
    }
    return null
  })
  const store = {
    getItem: vi.fn((_key: string) => 'value'),
    setItem: vi.fn(),
  }
  return {
    request,
    store,
    getKVStore: vi.fn((_name: string) => store),
    closeKVStore: vi.fn((_name: string) => {}),
    changeListeners,
    stopListeners,
    stopWorker() {
      for (const listener of stopListeners) {
        listener()
      }
    },
    emit(change: unknown, connection?: number) {
      for (const listener of changeListeners) {
        listener(change, connection)
      }
    },
  }
})
vi.mock('electron', () => ({ app: { getPath: (name: string) => `/${name}` } }))
vi.mock('../../src/main/sqlite/index.js', () => ({
  getDatabaseDirectory: () => '/userData/SQLite',
  getSQLiteClient: () => ({ request: mocks.request }),
  getKVStore: mocks.getKVStore,
  closeKVStore: mocks.closeKVStore,
  onSQLiteWorkerStop(listener: () => void) {
    mocks.stopListeners.add(listener)
    return () => mocks.stopListeners.delete(listener)
  },
  onDatabaseChange(listener: (change: unknown, connection?: number) => void) {
    mocks.changeListeners.add(listener)
    return () => mocks.changeListeners.delete(listener)
  },
}))

const { createAttach } = await import('../../src/main/attach.js')
const { register } = await import('../../src/main/modules/sqlite.js')
const { createFakeWebContents, createFrame } = await import('../helpers/electron.js')
const { createRegistry } = await import('../helpers/registry.js')

const attach = createAttach(createRegistry({ sqlite: register }))
const frame = createFrame('file:///app/index.html')
let nextWebContentsId = 1

function setup(databases: Array<string> = ['app.db']) {
  const fake = Object.assign(createFakeWebContents(), { id: nextWebContentsId++ })
  attach(fake as unknown as WebContents, {
    origins: ['file://'],
    modules: { sqlite: { databases } },
  })
  const call = <T = unknown>(method: string, ...args: Array<unknown>) =>
    fake.invoke(`rne:sqlite:${method}`, frame, ...args) as Promise<T>
  return { fake, call }
}

function requests(op: string): Array<EngineRequest> {
  return mocks.request.mock.calls
    .map(([request]) => request as EngineRequest)
    .filter((request) => request.op === op)
}

const change: DatabaseChange = {
  databaseName: 'app.db',
  databaseFilePath: '/userData/SQLite/app.db',
  tableName: 't',
  rowId: 1,
}

beforeEach(() => {
  mocks.request.mockClear()
})

describe('sqlite module', () => {
  test('opens only granted databases', async () => {
    const { fake, call } = setup()
    await expect(call('open', 'app.db', {})).resolves.toEqual(expect.any(Number))
    await expect(call('open', ':memory:', {})).resolves.toEqual(expect.any(Number))
    expect(requests('open')).toEqual([
      { op: 'open', owner: fake.id, name: 'app.db', enableChangeListener: false },
      { op: 'open', owner: fake.id, name: ':memory:', enableChangeListener: false },
    ])
    await expect(call('open', 'other.db', {})).rejects.toThrow(
      'Database "other.db" is not granted to this window',
    )
    await expect(call('open', '../x', {})).rejects.toThrow('Invalid database name')
  })

  test('rejects directory options as unavailable', async () => {
    const { call } = setup()
    await expect(call('open', 'app.db', { directory: '/tmp' })).rejects.toThrow(
      'ERR_UNAVAILABLE: the "directory" option is not supported',
    )
  })

  test('forwards queries on its own connections', async () => {
    const { call } = setup()
    const connection = await call<number>('open', 'app.db', {})
    await call('run', connection, 'INSERT INTO t VALUES (?)', [1])
    expect(requests('run')).toEqual([
      { op: 'run', connection, source: 'INSERT INTO t VALUES (?)', params: [1] },
    ])
    const statement = await call<number>('prepare', connection, 'SELECT 1')
    await call('statementExecute', statement, [], true)
    expect(requests('statementExecute')).toEqual([
      { op: 'statementExecute', statement, params: [], raw: true },
    ])
    await call('columnNames', statement)
    expect(requests('columnNames')).toEqual([{ op: 'columnNames', statement }])
    await call('execute', connection, 'SELECT 1', [], false)
    expect(requests('execute')).toEqual([
      { op: 'execute', connection, source: 'SELECT 1', params: [], raw: false },
    ])
  })

  test('keeps connections to their window', async () => {
    const a = setup()
    const b = setup()
    const connection = await a.call<number>('open', 'app.db', {})
    const statement = await a.call<number>('prepare', connection, 'SELECT 1')
    await expect(b.call('exec', connection, 'DELETE FROM t')).rejects.toThrow('Unknown connection')
    await expect(b.call('statementExecute', statement, [])).rejects.toThrow('Unknown statement')
    await a.call('close', connection)
    await expect(a.call('columnNames', statement)).rejects.toThrow('Unknown statement')
    await expect(a.call('exec', connection, 'SELECT 1')).rejects.toThrow('Unknown connection')
  })

  test('closes connections when the page navigates', async () => {
    for (const event of ['did-navigate', 'render-process-gone', 'destroyed']) {
      const { fake, call } = setup()
      const connection = await call<number>('open', 'app.db', {})
      mocks.request.mockClear()
      fake.emit(event)
      expect(requests('closeOwner')).toEqual([{ op: 'closeOwner', owner: fake.id }])
      if (event !== 'destroyed') {
        await expect(call('exec', connection, 'SELECT 1')).rejects.toThrow('Unknown connection')
      }
    }
  })

  test('does not start the worker for windows without connections', () => {
    const { fake } = setup()
    fake.emit('did-navigate')
    expect(mocks.request).not.toHaveBeenCalled()
  })

  test('closes connections opened by a page that navigated away', async () => {
    const { fake, call } = setup()
    let resolve: (id: number) => void = () => {}
    mocks.request.mockImplementationOnce(() => new Promise((done) => (resolve = done)))
    const open = call('open', 'app.db', {})
    await Promise.resolve()
    fake.emit('did-navigate')
    resolve(500)
    await expect(open).rejects.toThrow('Database is closed')
    expect(requests('close')).toEqual([{ op: 'close', connection: 500 }])
  })

  test('sends changes to listening windows', async () => {
    const a = setup()
    const b = setup()
    const c = setup()
    await a.call('open', 'app.db', { enableChangeListener: true })
    await b.call('open', 'app.db', {})
    mocks.emit(change)
    expect(a.fake.sent).toEqual([['rne:sqlite:change', change]])
    expect(b.fake.sent).toEqual([])
    expect(c.fake.sent).toEqual([])
    a.fake.mainFrame = createFrame('https://example.com/')
    mocks.emit(change)
    expect(a.fake.sent).toHaveLength(1)
  })

  test('sends in-memory changes only to the writing window', async () => {
    const a = setup()
    const b = setup()
    const connection = await a.call<number>('open', ':memory:', { enableChangeListener: true })
    await b.call('open', ':memory:', { enableChangeListener: true })
    const memoryChange = { ...change, databaseName: ':memory:', databaseFilePath: ':memory:' }
    mocks.emit(memoryChange, connection)
    expect(a.fake.sent).toEqual([['rne:sqlite:change', memoryChange]])
    expect(b.fake.sent).toEqual([])
  })

  test('shares a connection per database unless useNewConnection is set', async () => {
    const { call } = setup()
    const first = await call('open', 'app.db', {})
    await expect(call('open', 'app.db', {})).resolves.toBe(first)
    const listening = await call('open', 'app.db', { enableChangeListener: true })
    const separate = await call('open', 'app.db', { useNewConnection: true })
    expect(new Set([first, listening, separate]).size).toBe(3)
    expect(requests('open')).toHaveLength(3)
    await call('close', first)
    expect(requests('close')).toEqual([])
    await call('exec', first, 'SELECT 1')
    await call('close', first)
    expect(requests('close')).toEqual([{ op: 'close', connection: first }])
    await expect(call('exec', first, 'SELECT 1')).rejects.toThrow('Unknown connection')
  })

  test('never shares :memory: connections', async () => {
    const { call } = setup()
    const first = await call('open', ':memory:', {})
    await expect(call('open', ':memory:', {})).resolves.not.toBe(first)
  })

  test("closes main's kv-store before deleting its database", async () => {
    const { call } = setup(['ExpoSQLiteStorage'])
    await call('deleteDatabase', 'ExpoSQLiteStorage')
    expect(mocks.closeKVStore).toHaveBeenCalledWith('ExpoSQLiteStorage')
  })

  test('rejects connections and statements of a stopped worker', async () => {
    const { fake, call } = setup()
    const connection = await call('open', 'app.db', { enableChangeListener: true })
    const statement = await call('prepare', connection, 'SELECT 1')
    mocks.stopWorker()
    await expect(call('exec', connection, 'SELECT 1')).rejects.toThrow('Database is closed')
    await expect(call('columnNames', statement)).rejects.toThrow('Statement is finalized')
    mocks.emit(change, 999)
    expect(fake.sent).toEqual([])
    await expect(call('open', 'app.db', {})).resolves.not.toBe(connection)
  })

  test('does not let pages close the shared kv-store connection', () => {
    const { fake } = setup(['ExpoSQLiteStorage'])
    expect(fake.sendSync('rne:sqlite:kvSync', frame, 'ExpoSQLiteStorage', 'close', [])).toEqual({
      ok: false,
      error: 'Unknown method "close"',
    })
  })

  test('deletes only granted databases', async () => {
    const { call } = setup()
    await call('deleteDatabase', 'app.db')
    expect(requests('deleteDatabase')).toEqual([{ op: 'deleteDatabase', name: 'app.db' }])
    await expect(call('deleteDatabase', 'other.db')).rejects.toThrow(
      'is not granted to this window',
    )
  })

  test('serves sync kv calls for granted stores', () => {
    const { fake } = setup(['ExpoSQLiteStorage'])
    expect(
      fake.sendSync('rne:sqlite:kvSync', frame, 'ExpoSQLiteStorage', 'getItem', ['k']),
    ).toEqual({
      ok: true,
      value: 'value',
    })
    expect(mocks.getKVStore).toHaveBeenLastCalledWith('ExpoSQLiteStorage')
    expect(mocks.store.getItem).toHaveBeenLastCalledWith('k')
  })

  test('rejects ungranted stores and unknown methods', () => {
    const { fake } = setup(['ExpoSQLiteStorage'])
    expect(fake.sendSync('rne:sqlite:kvSync', frame, 'other', 'getItem', ['k'])).toEqual({
      ok: false,
      error: 'Database "other" is not granted to this window',
    })
    expect(fake.sendSync('rne:sqlite:kvSync', frame, ':memory:', 'getItem', ['k'])).toEqual({
      ok: false,
      error: 'Invalid database name',
    })
    expect(
      fake.sendSync('rne:sqlite:kvSync', frame, 'ExpoSQLiteStorage', 'constructor', []),
    ).toEqual({ ok: false, error: 'Unknown method "constructor"' })
  })

  test('sends changes made by main to listening windows', async () => {
    const { fake, call } = setup(['ExpoSQLiteStorage'])
    await call('open', 'ExpoSQLiteStorage', { enableChangeListener: true })
    const kvChange = {
      ...change,
      databaseName: 'ExpoSQLiteStorage',
      tableName: 'storage',
      rowId: -1,
    }
    mocks.emit(kvChange)
    expect(fake.sent).toEqual([['rne:sqlite:change', kvChange]])
  })

  test('reports the database directory', () => {
    const { fake } = setup()
    expect(fake.sendSync('rne:sqlite:constants', frame)).toEqual({
      ok: true,
      value: { defaultDatabaseDirectory: '/userData/SQLite' },
    })
  })
})
