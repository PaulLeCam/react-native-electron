import { channel } from '../../shared/channels.js'
import type { KVSyncMethod, SQLiteConstants, SQLiteOpenOptions } from '../../types.js'
import type { ModuleContext, SQLiteModuleOptions } from '../attach.js'
import { isAllowedURL } from '../origins.js'
import {
  closeKVStore,
  getDatabaseDirectory,
  getKVStore,
  getSQLiteClient,
  onDatabaseChange,
  onSQLiteWorkerStop,
} from '../sqlite/index.js'
import { isValidDatabaseName, MEMORY_DATABASE } from '../sqlite/names.js'
import type { BindParams, EngineRequest } from '../sqlite/protocol.js'

const KV_SYNC_METHODS: ReadonlySet<KVSyncMethod> = new Set([
  'getItem',
  'setItem',
  'removeItem',
  'getAllKeys',
  'clear',
  'getLength',
  'getKeyByIndex',
])

/** `shared`: key in `shared` connections, `references`: opens not closed yet */
type OpenConnection = {
  name: string
  listening: boolean
  shared: string | null
  references: number
}

export function register(context: ModuleContext, { databases }: SQLiteModuleOptions): void {
  const { webContents, origins, handle, onSync } = context
  const owner = webContents.id
  const granted = new Set([...databases, MEMORY_DATABASE])
  const connections = new Map<number, OpenConnection>()
  // Statement id to connection id
  const statements = new Map<number, number>()
  // Connections reused by opens without `useNewConnection`, as Expo, keyed by name and options
  const shared = new Map<string, Promise<number>>()
  // Ids of a stopped worker, rejected as closed until the page goes away
  const closedConnections = new Set<number>()
  const finalizedStatements = new Set<number>()
  // Incremented when the page goes away, to drop connections opened by the previous page
  let generation = 0
  let used = false

  function request<T>(engineRequest: EngineRequest): Promise<T> {
    return getSQLiteClient().request<T>(engineRequest)
  }

  function checkName(name: unknown): string {
    if (!isValidDatabaseName(name)) {
      throw new Error('Invalid database name')
    }
    if (!granted.has(name)) {
      throw new Error(`Database "${name}" is not granted to this window`)
    }
    return name
  }

  function checkConnection(connection: unknown): number {
    if (typeof connection !== 'number' || !connections.has(connection)) {
      throw new Error(
        closedConnections.has(connection as number) ? 'Database is closed' : 'Unknown connection',
      )
    }
    return connection
  }

  function checkStatement(statement: unknown): number {
    if (typeof statement !== 'number' || !statements.has(statement)) {
      throw new Error(
        finalizedStatements.has(statement as number)
          ? 'Statement is finalized'
          : 'Unknown statement',
      )
    }
    return statement
  }

  function forgetConnection(connection: number): void {
    const open = connections.get(connection)
    if (open?.shared != null) {
      shared.delete(open.shared)
    }
    connections.delete(connection)
    for (const [statement, owning] of statements) {
      if (owning === connection) {
        statements.delete(statement)
      }
    }
  }

  function closeAll(): void {
    generation++
    closedConnections.clear()
    finalizedStatements.clear()
    connections.clear()
    shared.clear()
    statements.clear()
    if (used) {
      used = false
      void request({ op: 'closeOwner', owner }).catch(() => {})
    }
  }

  async function openConnection(
    name: string,
    listening: boolean,
    key: string | null,
  ): Promise<number> {
    const opening = generation
    used = true
    const connection = await request<number>({
      op: 'open',
      owner,
      name,
      enableChangeListener: listening,
    })
    if (opening !== generation) {
      void request({ op: 'close', connection }).catch(() => {})
      throw new Error('Database is closed')
    }
    connections.set(connection, { name, listening, shared: key, references: 0 })
    return connection
  }

  handle(channel('sqlite', 'open'), async (_event, name, options) => {
    const { directory, enableChangeListener, useNewConnection } = (options ??
      {}) as SQLiteOpenOptions
    if (directory != null) {
      throw new Error('ERR_UNAVAILABLE: the "directory" option is not supported')
    }
    const checked = checkName(name)
    const listening = enableChangeListener === true
    if (useNewConnection === true || checked === MEMORY_DATABASE) {
      const connection = await openConnection(checked, listening, null)
      ;(connections.get(connection) as OpenConnection).references++
      return connection
    }
    const key = `${checked}\0${listening}`
    let opening = shared.get(key)
    if (opening == null) {
      opening = openConnection(checked, listening, key)
      shared.set(key, opening)
      opening.catch(() => {
        if (shared.get(key) === opening) {
          shared.delete(key)
        }
      })
    }
    const connection = await opening
    const open = connections.get(connection)
    if (open == null) {
      throw new Error('Database is closed')
    }
    open.references++
    return connection
  })
  handle(channel('sqlite', 'close'), async (_event, connection) => {
    const checked = checkConnection(connection)
    const open = connections.get(checked) as OpenConnection
    open.references--
    if (open.references > 0) {
      return
    }
    forgetConnection(checked)
    await request({ op: 'close', connection: checked })
  })
  handle(channel('sqlite', 'exec'), (_event, connection, source) =>
    request({ op: 'exec', connection: checkConnection(connection), source: String(source) }),
  )
  for (const op of ['run', 'getAll', 'getFirst'] as const) {
    handle(channel('sqlite', op), (_event, connection, source, params) =>
      request({
        op,
        connection: checkConnection(connection),
        source: String(source),
        params: (params ?? []) as BindParams,
      }),
    )
  }
  handle(channel('sqlite', 'prepare'), async (_event, connection, source) => {
    const checked = checkConnection(connection)
    const statement = await request<number>({
      op: 'prepare',
      connection: checked,
      source: String(source),
    })
    if (connections.has(checked)) {
      statements.set(statement, checked)
    }
    return statement
  })
  handle(channel('sqlite', 'execute'), (_event, connection, source, params, raw) =>
    request({
      op: 'execute',
      connection: checkConnection(connection),
      source: String(source),
      params: (params ?? []) as BindParams,
      raw: raw === true,
    }),
  )
  handle(channel('sqlite', 'statementExecute'), (_event, statement, params, raw) =>
    request({
      op: 'statementExecute',
      statement: checkStatement(statement),
      params: (params ?? []) as BindParams,
      raw: raw === true,
    }),
  )
  handle(channel('sqlite', 'columnNames'), (_event, statement) =>
    request({ op: 'columnNames', statement: checkStatement(statement) }),
  )
  handle(channel('sqlite', 'finalize'), async (_event, statement) => {
    const checked = checkStatement(statement)
    statements.delete(checked)
    await request({ op: 'finalize', statement: checked })
  })
  handle(channel('sqlite', 'isInTransaction'), (_event, connection) =>
    request({ op: 'isInTransaction', connection: checkConnection(connection) }),
  )
  handle(channel('sqlite', 'deleteDatabase'), (_event, name) => {
    const checked = checkName(name)
    // Main's kv-store connection would keep using the deleted file
    closeKVStore(checked)
    return request({ op: 'deleteDatabase', name: checked })
  })
  onSync(channel('sqlite', 'kvSync'), (_event, name, method, args) => {
    const checked = checkName(name)
    if (checked === MEMORY_DATABASE) {
      throw new Error('Invalid database name')
    }
    if (!KV_SYNC_METHODS.has(method as KVSyncMethod)) {
      throw new Error(`Unknown method "${String(method)}"`)
    }
    const store = getKVStore(checked)
    const call = store[method as KVSyncMethod] as (...args: Array<unknown>) => unknown
    return call.apply(store, Array.isArray(args) ? args : [])
  })
  onSync(
    channel('sqlite', 'constants'),
    (): SQLiteConstants => ({
      defaultDatabaseDirectory: getDatabaseDirectory(),
    }),
  )

  const removeChangeListener = onDatabaseChange((change, connection) => {
    let listening = false
    if (change.databaseName === MEMORY_DATABASE) {
      listening = connection != null && connections.get(connection)?.listening === true
    } else {
      for (const open of connections.values()) {
        if (open.name === change.databaseName && open.listening) {
          listening = true
          break
        }
      }
    }
    if (listening && isAllowedURL(webContents.mainFrame.url, origins)) {
      webContents.send(channel('sqlite', 'change'), change)
    }
  })

  const removeStopListener = onSQLiteWorkerStop(() => {
    // The worker's connections are gone: opens in progress are dropped, ids reject as closed
    generation++
    for (const connection of connections.keys()) {
      closedConnections.add(connection)
    }
    for (const statement of statements.keys()) {
      finalizedStatements.add(statement)
    }
    connections.clear()
    statements.clear()
    shared.clear()
  })

  webContents.on('did-navigate', closeAll)
  webContents.on('render-process-gone', closeAll)
  webContents.once('destroyed', () => {
    removeChangeListener()
    removeStopListener()
    closeAll()
  })
}
