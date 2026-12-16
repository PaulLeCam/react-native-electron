import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { constants, DatabaseSync, type StatementSync } from 'node:sqlite'

import { MEMORY_DATABASE } from './names.js'
import type {
  BindParams,
  BindValue,
  DatabaseChange,
  EngineRequest,
  ExecuteResult,
  RunResult,
} from './protocol.js'

/** Tables a statement writes, `true` when every write to the table is an insert */
type Writes = Map<string, boolean>

type Connection = {
  id: number
  owner: number
  name: string
  path: string
  db: DatabaseSync
  /** Collects the tables written by statements being prepared */
  writes: Writes | null
  statements: Set<number>
}

type Statement = { connection: Connection; statement: StatementSync; writes: Writes }

export type Engine = { handle(request: EngineRequest): unknown }

function toBindValue(value: BindValue): Exclude<BindValue, boolean> {
  return typeof value === 'boolean' ? Number(value) : value
}

function toNumber(value: unknown): unknown {
  return typeof value === 'bigint' ? Number(value) : value
}

/** Converts the integers of a row, read as bigints */
function toRow(row: unknown): unknown {
  if (Array.isArray(row)) {
    return row.map(toNumber)
  }
  if (row == null) {
    return null
  }
  const converted: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(row)) {
    converted[key] = toNumber(value)
  }
  return converted
}

function bind(params: BindParams): Array<unknown> {
  if (Array.isArray(params)) {
    return params.map(toBindValue)
  }
  const named: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(params)) {
    named[key] = toBindValue(value)
  }
  return [named]
}

export function createEngine(
  directory: string,
  emit: (change: DatabaseChange, connection: number) => void,
  /** Ids start after it, so ids of a restarted worker never match those of a previous one */
  firstId = 0,
): Engine {
  const connections = new Map<number, Connection>()
  const statements = new Map<number, Statement>()
  let lastId = firstId

  function getConnection(id: number): Connection {
    const connection = connections.get(id)
    if (connection == null) {
      throw new Error('Database is closed')
    }
    return connection
  }

  function getStatement(id: number): Statement {
    const statement = statements.get(id)
    if (statement == null) {
      throw new Error('Statement is finalized')
    }
    return statement
  }

  /** Prepares `source`, ignoring unknown named parameters like Expo */
  function prepare(connection: Connection, source: string): [StatementSync, Writes] {
    return collect(connection, () => {
      const statement = connection.db.prepare(source)
      statement.setAllowUnknownNamedParameters(true)
      // Integers beyond 2^53 would throw, Expo reads them as lossy numbers
      statement.setReadBigInts(true)
      return statement
    })
  }

  function collect<T>(connection: Connection, task: () => T): [T, Writes] {
    const writes: Writes = new Map()
    connection.writes = writes
    try {
      return [task(), writes]
    } finally {
      connection.writes = null
    }
  }

  function open(owner: number, name: string): number {
    const memory = name === MEMORY_DATABASE
    const path = memory ? MEMORY_DATABASE : join(directory, name)
    if (!memory) {
      mkdirSync(directory, { recursive: true })
    }
    const db = new DatabaseSync(path, { enableForeignKeyConstraints: true })
    const id = ++lastId
    const connection: Connection = {
      id,
      owner,
      name,
      path,
      db,
      writes: null,
      statements: new Set(),
    }
    try {
      db.enableDefensive(true)
      db.exec('PRAGMA busy_timeout = 0')
      if (!memory) {
        db.exec('PRAGMA journal_mode = WAL')
      }
      db.setAuthorizer((action, table) => {
        if (action === constants.SQLITE_ATTACH) {
          return constants.SQLITE_DENY
        }
        const writes = connection.writes
        if (
          writes != null &&
          table != null &&
          !table.startsWith('sqlite_') &&
          (action === constants.SQLITE_INSERT ||
            action === constants.SQLITE_UPDATE ||
            action === constants.SQLITE_DELETE)
        ) {
          writes.set(table, (writes.get(table) ?? true) && action === constants.SQLITE_INSERT)
        }
        return constants.SQLITE_OK
      })
    } catch (error) {
      db.close()
      throw error
    }
    connections.set(id, connection)
    return id
  }

  function close(id: number): void {
    const connection = connections.get(id)
    if (connection == null) {
      return
    }
    for (const statement of connection.statements) {
      statements.delete(statement)
    }
    connections.delete(id)
    connection.db.close()
  }

  function emitChanges(connection: Connection, writes: Writes, result: RunResult | null): void {
    if (result?.changes === 0) {
      return
    }
    for (const [tableName, insertOnly] of writes) {
      const single = result != null && result.changes === 1 && insertOnly && writes.size === 1
      emit(
        {
          databaseName: connection.name,
          databaseFilePath: connection.path,
          tableName,
          rowId: single ? result.lastInsertRowId : -1,
        },
        connection.id,
      )
    }
  }

  function runStatement(
    connection: Connection,
    statement: StatementSync,
    writes: Writes,
    params: BindParams,
  ): RunResult {
    const { lastInsertRowid, changes } = statement.run(...(bind(params) as []))
    const result = { lastInsertRowId: Number(lastInsertRowid), changes: Number(changes) }
    emitChanges(connection, writes, result)
    return result
  }

  function totalChanges(db: DatabaseSync): number {
    return Number((db.prepare('SELECT total_changes() AS n').get() as { n: number }).n)
  }

  function deleteDatabase(name: string): void {
    for (const connection of connections.values()) {
      if (connection.name === name) {
        throw new Error(`Database "${name}" is open`)
      }
    }
    const path = join(directory, name)
    if (name === MEMORY_DATABASE || !existsSync(path)) {
      throw new Error(`Database "${name}" not found`)
    }
    for (const file of [path, `${path}-wal`, `${path}-shm`]) {
      rmSync(file, { force: true })
    }
  }

  function handle(request: EngineRequest): unknown {
    switch (request.op) {
      case 'open':
        return open(request.owner, request.name)
      case 'close':
        close(request.connection)
        return null
      case 'closeOwner':
        for (const [id, connection] of connections) {
          if (connection.owner === request.owner) {
            close(id)
          }
        }
        return null
      case 'exec': {
        const connection = getConnection(request.connection)
        const before = totalChanges(connection.db)
        const [, writes] = collect(connection, () => connection.db.exec(request.source))
        if (totalChanges(connection.db) !== before) {
          emitChanges(connection, writes, null)
        }
        return null
      }
      case 'run': {
        const connection = getConnection(request.connection)
        const [statement, writes] = prepare(connection, request.source)
        return runStatement(connection, statement, writes, request.params)
      }
      case 'getAll':
      case 'getFirst': {
        const connection = getConnection(request.connection)
        const [statement, writes] = prepare(connection, request.source)
        return read(connection, statement, writes, request.params, request.op === 'getFirst')
      }
      case 'prepare': {
        const connection = getConnection(request.connection)
        const [statement, writes] = prepare(connection, request.source)
        const id = ++lastId
        statements.set(id, { connection, statement, writes })
        connection.statements.add(id)
        return id
      }
      case 'execute': {
        const connection = getConnection(request.connection)
        const [statement, writes] = prepare(connection, request.source)
        return execute(connection, statement, writes, request.params, request.raw)
      }
      case 'statementExecute': {
        const { connection, statement, writes } = getStatement(request.statement)
        return execute(connection, statement, writes, request.params, request.raw)
      }
      case 'columnNames':
        return getStatement(request.statement)
          .statement.columns()
          .map(({ name }) => name)
      case 'finalize': {
        const statement = statements.get(request.statement)
        statement?.connection.statements.delete(request.statement)
        statements.delete(request.statement)
        return null
      }
      case 'isInTransaction':
        return getConnection(request.connection).db.isTransaction
      case 'deleteDatabase':
        deleteDatabase(request.name)
        return null
    }
  }

  /** Runs a statement, also returning its rows when it has columns */
  function execute(
    connection: Connection,
    statement: StatementSync,
    writes: Writes,
    params: BindParams,
    raw: boolean,
  ): ExecuteResult {
    const columns = statement.columns().map(({ name }) => name)
    if (columns.length === 0) {
      return { columns, rows: [], ...runStatement(connection, statement, writes, params) }
    }
    statement.setReturnArrays(raw)
    let rows: Array<unknown>
    try {
      rows = read(connection, statement, writes, params, false) as Array<unknown>
    } finally {
      statement.setReturnArrays(false)
    }
    const { changes, id } = connection.db
      .prepare('SELECT changes() AS changes, last_insert_rowid() AS id')
      .get() as { changes: number; id: number }
    return { columns, rows, lastInsertRowId: id, changes }
  }

  /** Reads rows, reporting writes of `RETURNING` statements */
  function read(
    connection: Connection,
    statement: StatementSync,
    writes: Writes,
    params: BindParams,
    first: boolean,
  ): unknown {
    const args = bind(params) as []
    const before = writes.size > 0 ? totalChanges(connection.db) : 0
    const value = first ? toRow(statement.get(...args)) : statement.all(...args).map(toRow)
    if (writes.size > 0 && totalChanges(connection.db) !== before) {
      emitChanges(connection, writes, null)
    }
    return value
  }

  return { handle }
}
