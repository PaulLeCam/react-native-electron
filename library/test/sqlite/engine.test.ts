import { existsSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, test } from 'vitest'

import { createEngine } from '../../src/main/sqlite/engine.js'
import type { DatabaseChange, EngineRequest } from '../../src/main/sqlite/protocol.js'

let directory: string
let changes: Array<DatabaseChange>
let engine: ReturnType<typeof createEngine>

function call<T = unknown>(request: EngineRequest): T {
  return engine.handle(request) as T
}

function open(name = 'app.db', owner = 1): number {
  return call<number>({ op: 'open', owner, name, enableChangeListener: false })
}

beforeEach(() => {
  directory = join(mkdtempSync(join(tmpdir(), 'rne-sqlite-')), 'SQLite')
  changes = []
  engine = createEngine(directory, (change) => changes.push(change))
})

describe('engine', () => {
  test('opens databases in the directory with WAL', () => {
    const connection = open()
    expect(existsSync(join(directory, 'app.db'))).toBe(true)
    expect(call({ op: 'getFirst', connection, source: 'PRAGMA journal_mode', params: [] })).toEqual(
      { journal_mode: 'wal' },
    )
  })

  test('binds named and positional parameters', () => {
    const connection = open()
    call({ op: 'exec', connection, source: 'CREATE TABLE t (a, b)' })
    const insert = 'INSERT INTO t VALUES ($a, $b)'
    call({ op: 'run', connection, source: 'INSERT INTO t VALUES (?, ?)', params: [1, 'a'] })
    call({ op: 'run', connection, source: insert, params: { $a: 2, $b: 'b' } })
    call({
      op: 'run',
      connection,
      source: 'INSERT INTO t VALUES (:a, :b)',
      params: { ':a': 3, ':b': 'c' },
    })
    call({
      op: 'run',
      connection,
      source: 'INSERT INTO t VALUES (@a, @b)',
      params: { '@a': 4, '@b': 'd' },
    })
    call({ op: 'run', connection, source: insert, params: { $a: true, $b: null } })
    expect(call({ op: 'getAll', connection, source: 'SELECT * FROM t', params: [] })).toEqual([
      { a: 1, b: 'a' },
      { a: 2, b: 'b' },
      { a: 3, b: 'c' },
      { a: 4, b: 'd' },
      { a: 1, b: null },
    ])
  })

  test('reads integers beyond 2^53 as lossy numbers, as Expo', () => {
    const connection = open()
    const source = 'SELECT 9007199254740993 AS n'
    expect(call({ op: 'getAll', connection, source, params: [] })).toEqual([{ n: 2 ** 53 }])
    expect(call({ op: 'getFirst', connection, source, params: [] })).toEqual({ n: 2 ** 53 })
    expect(call({ op: 'execute', connection, source, params: [], raw: true })).toMatchObject({
      rows: [[2 ** 53]],
    })
  })

  test('ignores unknown named parameters, as Expo', () => {
    const connection = open()
    call({ op: 'exec', connection, source: 'CREATE TABLE t (a)' })
    call({ op: 'run', connection, source: 'INSERT INTO t VALUES ($a)', params: { $a: 1, $b: 2 } })
    expect(call({ op: 'getAll', connection, source: 'SELECT * FROM t', params: [] })).toEqual([
      { a: 1 },
    ])
  })

  test('numbers connections and statements from firstId', () => {
    const offset = createEngine(directory, () => {}, 1000)
    const connection = offset.handle({
      op: 'open',
      owner: 1,
      name: 'app.db',
      enableChangeListener: false,
    })
    expect(connection).toBe(1001)
    expect(offset.handle({ op: 'prepare', connection: 1001, source: 'SELECT 1' })).toBe(1002)
  })

  test('runs, reads and prepares', () => {
    const connection = open()
    call({ op: 'exec', connection, source: 'CREATE TABLE t (a)' })
    expect(
      call({ op: 'run', connection, source: 'INSERT INTO t VALUES (?)', params: [1] }),
    ).toEqual({
      lastInsertRowId: 1,
      changes: 1,
    })
    expect(
      call({ op: 'getFirst', connection, source: 'SELECT a FROM t WHERE a = ?', params: [1] }),
    ).toEqual({ a: 1 })
    expect(
      call({ op: 'getFirst', connection, source: 'SELECT a FROM t WHERE a = ?', params: [9] }),
    ).toBeNull()
    const statement = call<number>({
      op: 'prepare',
      connection,
      source: 'INSERT INTO t VALUES (?)',
    })
    expect(call({ op: 'statementExecute', statement, params: [2], raw: false })).toEqual({
      columns: [],
      rows: [],
      lastInsertRowId: 2,
      changes: 1,
    })
    const select = call<number>({ op: 'prepare', connection, source: 'SELECT a FROM t ORDER BY a' })
    expect(call({ op: 'columnNames', statement: select })).toEqual(['a'])
    expect(call({ op: 'statementExecute', statement: select, params: [], raw: false })).toEqual({
      columns: ['a'],
      rows: [{ a: 1 }, { a: 2 }],
      lastInsertRowId: 2,
      changes: 1,
    })
    expect(call({ op: 'statementExecute', statement: select, params: [], raw: true })).toEqual(
      expect.objectContaining({ rows: [[1], [2]] }),
    )
    expect(
      call({ op: 'execute', connection, source: 'SELECT a FROM t', params: [], raw: false }),
    ).toEqual(expect.objectContaining({ columns: ['a'], rows: [{ a: 1 }, { a: 2 }] }))
    expect(
      call({
        op: 'execute',
        connection,
        source: 'DELETE FROM t WHERE a = ?',
        params: [1],
        raw: false,
      }),
    ).toEqual({ columns: [], rows: [], lastInsertRowId: 2, changes: 1 })
    call({ op: 'finalize', statement })
    expect(() => call({ op: 'statementExecute', statement, params: [3], raw: false })).toThrow(
      'Statement is finalized',
    )
  })

  test('denies ATTACH', () => {
    const connection = open()
    const other = join(directory, 'other.db')
    expect(() =>
      call({ op: 'exec', connection, source: `ATTACH DATABASE '${other}' AS other` }),
    ).toThrow('not authorized')
    expect(existsSync(other)).toBe(false)
  })

  test('rejects a write while another connection holds the lock', () => {
    const a = open()
    const b = open()
    call({ op: 'exec', connection: a, source: 'CREATE TABLE t (a)' })
    call({ op: 'exec', connection: a, source: 'BEGIN; INSERT INTO t VALUES (1)' })
    const start = performance.now()
    expect(() =>
      call({ op: 'run', connection: b, source: 'INSERT INTO t VALUES (2)', params: [] }),
    ).toThrow('database is locked')
    expect(performance.now() - start).toBeLessThan(100)
  })

  test('closing a connection rolls back its transaction', () => {
    const a = open()
    const b = open()
    call({ op: 'exec', connection: a, source: 'CREATE TABLE t (a)' })
    call({ op: 'exec', connection: a, source: 'BEGIN; INSERT INTO t VALUES (1)' })
    call({ op: 'close', connection: a })
    call({ op: 'run', connection: b, source: 'INSERT INTO t VALUES (2)', params: [] })
    expect(call({ op: 'getAll', connection: b, source: 'SELECT a FROM t', params: [] })).toEqual([
      { a: 2 },
    ])
  })

  test("closes an owner's connections", () => {
    const a1 = open('app.db', 1)
    const a2 = open(':memory:', 1)
    const b = open('app.db', 2)
    call({ op: 'closeOwner', owner: 1 })
    for (const connection of [a1, a2]) {
      expect(() => call({ op: 'exec', connection, source: 'SELECT 1' })).toThrow(
        'Database is closed',
      )
    }
    expect(() => call({ op: 'exec', connection: b, source: 'SELECT 1' })).not.toThrow()
  })

  test('reports transactions', () => {
    const connection = open()
    expect(call({ op: 'isInTransaction', connection })).toBe(false)
    call({ op: 'exec', connection, source: 'BEGIN' })
    expect(call({ op: 'isInTransaction', connection })).toBe(true)
    call({ op: 'exec', connection, source: 'COMMIT' })
    expect(call({ op: 'isInTransaction', connection })).toBe(false)
  })

  test('emits changes per table and statement', () => {
    const connection = open()
    call({ op: 'exec', connection, source: 'CREATE TABLE t (a); CREATE TABLE u (a)' })
    changes.length = 0
    call({ op: 'run', connection, source: 'INSERT INTO t VALUES (1)', params: [] })
    expect(changes).toEqual([
      {
        databaseName: 'app.db',
        databaseFilePath: join(directory, 'app.db'),
        tableName: 't',
        rowId: 1,
      },
    ])
    call({ op: 'run', connection, source: 'INSERT INTO t VALUES (2)', params: [] })
    changes.length = 0
    call({ op: 'run', connection, source: 'UPDATE t SET a = a + 1', params: [] })
    expect(changes).toEqual([expect.objectContaining({ tableName: 't', rowId: -1 })])
    changes.length = 0
    call({ op: 'exec', connection, source: 'INSERT INTO t VALUES (5); DELETE FROM u' })
    expect(changes.map((change) => change.tableName).sort()).toEqual(['t', 'u'])
    changes.length = 0
    call({ op: 'getAll', connection, source: 'SELECT * FROM t', params: [] })
    const statement = call<number>({
      op: 'prepare',
      connection,
      source: 'INSERT INTO u VALUES (?)',
    })
    expect(changes).toEqual([])
    call({ op: 'statementExecute', statement, params: [1], raw: false })
    expect(changes).toEqual([expect.objectContaining({ tableName: 'u', rowId: 1 })])
  })

  test('deletes databases', () => {
    const connection = open()
    call({ op: 'exec', connection, source: 'CREATE TABLE t (a)' })
    expect(() => call({ op: 'deleteDatabase', name: 'app.db' })).toThrow(
      'Database "app.db" is open',
    )
    call({ op: 'close', connection })
    writeFileSync(join(directory, 'app.db-wal'), '')
    writeFileSync(join(directory, 'app.db-shm'), '')
    call({ op: 'deleteDatabase', name: 'app.db' })
    for (const file of ['app.db', 'app.db-wal', 'app.db-shm']) {
      expect(existsSync(join(directory, file))).toBe(false)
    }
    expect(() => call({ op: 'deleteDatabase', name: 'nope.db' })).toThrow(
      'Database "nope.db" not found',
    )
  })

  test('keeps :memory: private', () => {
    const a = open(':memory:')
    const b = open(':memory:')
    call({ op: 'exec', connection: a, source: 'CREATE TABLE t (a)' })
    expect(() => call({ op: 'exec', connection: b, source: 'SELECT * FROM t' })).toThrow(
      'no such table',
    )
    expect(existsSync(directory)).toBe(false)
  })
})
