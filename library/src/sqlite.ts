import {
  createContext,
  createElement,
  memo,
  type NamedExoticComponent,
  type ReactNode,
  use,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'

import { callRemote } from './renderer/remote.js'
import { callRemoteSync } from './renderer/remoteSync.js'
import { UnavailabilityError } from './shared/errors.js'
import type {
  SQLiteBindValue as BindValue,
  SQLiteChangeRecord,
  SQLiteExecuteRecord,
  SQLiteRunResult,
} from './types.js'

export type SQLiteBindBlobValue = Uint8Array | ArrayBuffer
export type SQLiteBindValue = string | number | null | boolean | SQLiteBindBlobValue
export type SQLiteBindParams = Record<string, SQLiteBindValue> | Array<SQLiteBindValue>
export type SQLiteVariadicBindParams = Array<SQLiteBindValue>
export type { SQLiteRunResult }

export type SQLiteOpenOptions = {
  /** Emit `addDatabaseChangeListener()` events for writes made through this module */
  enableChangeListener?: boolean
  /** Opens a connection of its own instead of sharing the connection of the same database and options */
  useNewConnection?: boolean
  /** Ignored: statements are finalized when the connection closes */
  finalizeUnusedStatementsBeforeClosing?: boolean
}

export type DatabaseChangeEvent = SQLiteChangeRecord

export type EventSubscription = { remove(): void }

const MODULE = 'SQLite'

function getRemote() {
  return typeof window === 'undefined' ? undefined : window.ReactNativeElectron?.sqlite
}

type Remote = NonNullable<ReturnType<typeof getRemote>>

/** Calls the preload API, mapping a missing preload or module to `ERR_UNAVAILABLE` */
function call<T>(method: string, task: (remote: Remote) => Promise<T>): Promise<T> {
  return callRemote('sqlite', method, () => {
    const remote = getRemote()
    if (remote == null) {
      throw new Error(`No handler registered for rne:sqlite:${method}`)
    }
    return task(remote)
  })
}

function unavailable(method: string, hint?: string): UnavailabilityError {
  return new UnavailabilityError(MODULE, method, hint)
}

/** Expo's binding of array, object or variadic parameters, blobs as `Uint8Array` */
function normalizeParams(params: Array<unknown>): Array<BindValue> | Record<string, BindValue> {
  let bindParams = params.length > 1 ? params : params[0]
  if (bindParams == null) {
    bindParams = []
  }
  if (
    typeof bindParams !== 'object' ||
    bindParams instanceof ArrayBuffer ||
    ArrayBuffer.isView(bindParams)
  ) {
    bindParams = [bindParams]
  }
  const toValue = (value: unknown): BindValue =>
    value instanceof ArrayBuffer ? new Uint8Array(value) : ((value ?? null) as BindValue)
  if (Array.isArray(bindParams)) {
    return bindParams.map(toValue)
  }
  return Object.fromEntries(
    Object.entries(bindParams as Record<string, unknown>).map(([key, value]) => [
      key,
      toValue(value),
    ]),
  )
}

function readDatabaseDirectory(): string {
  const remote = getRemote()
  if (remote == null) {
    return ''
  }
  try {
    return callRemoteSync('sqlite', 'defaultDatabaseDirectory', () => remote.getConstants())
      .defaultDatabaseDirectory
  } catch {
    return ''
  }
}

/** `<userData>/SQLite`, empty when the window is not attached with `sqlite` */
export const defaultDatabaseDirectory: string = readDatabaseDirectory()

/** No extension is bundled, loading extensions is unavailable */
export const bundledExtensions: Record<
  string,
  { libPath: string; entryPoint: string } | undefined
> = {}

function createDatabasePath(databaseName: string): string {
  if (databaseName === ':memory:' || defaultDatabaseDirectory === '') {
    return databaseName
  }
  const separator = defaultDatabaseDirectory.includes('\\') ? '\\' : '/'
  return `${defaultDatabaseDirectory}${separator}${databaseName}`
}

export interface SQLiteExecuteAsyncResult<T> extends AsyncIterableIterator<T> {
  readonly lastInsertRowId: number
  readonly changes: number
  getFirstAsync(): Promise<T | null>
  getAllAsync(): Promise<Array<T>>
  resetAsync(): Promise<void>
}

export interface SQLiteExecuteSyncResult<T> extends IterableIterator<T> {
  readonly lastInsertRowId: number
  readonly changes: number
  getFirstSync(): T | null
  getAllSync(): Array<T>
  resetSync(): void
}

/** A result whose rows were all read by `executeAsync()` */
function createExecuteResult<T>(record: SQLiteExecuteRecord): SQLiteExecuteAsyncResult<T> {
  const rows = record.rows as Array<T>
  let index = 0
  return {
    lastInsertRowId: record.lastInsertRowId,
    changes: record.changes,
    async getFirstAsync() {
      return rows[0] ?? null
    },
    async getAllAsync() {
      return rows
    },
    async resetAsync() {
      index = 0
    },
    async next() {
      return index < rows.length
        ? { done: false, value: rows[index++] }
        : { done: true, value: undefined }
    },
    [Symbol.asyncIterator]() {
      return this
    },
  }
}

/** Closes connections of databases collected without `closeAsync()` */
const databaseRegistry = new FinalizationRegistry<number>((connection) => {
  getRemote()
    ?.close(connection)
    .catch(() => {})
})

/** Finalizes statements collected without `finalizeAsync()` */
const statementRegistry = new FinalizationRegistry<number>((statement) => {
  getRemote()
    ?.finalize(statement)
    .catch(() => {})
})

/** A prepared statement, finalized by `finalizeAsync()`, when its database closes or when collected */
export class SQLiteStatement {
  /** Id of the connection */
  readonly nativeDatabase: number
  /** Id of the statement */
  readonly nativeStatement: number

  constructor(nativeDatabase: number, nativeStatement: number) {
    this.nativeDatabase = nativeDatabase
    this.nativeStatement = nativeStatement
    statementRegistry.register(this, nativeStatement, this)
  }

  executeAsync<T>(params: SQLiteBindParams): Promise<SQLiteExecuteAsyncResult<T>>
  executeAsync<T>(...params: SQLiteVariadicBindParams): Promise<SQLiteExecuteAsyncResult<T>>
  async executeAsync<T>(...params: Array<unknown>): Promise<SQLiteExecuteAsyncResult<T>> {
    const record = await call('statementExecute', (remote) =>
      remote.statementExecute(this.nativeStatement, normalizeParams(params), false),
    )
    return createExecuteResult<T>(record)
  }

  executeForRawResultAsync<T extends object>(
    params: SQLiteBindParams,
  ): Promise<SQLiteExecuteAsyncResult<Array<T[keyof T]>>>
  executeForRawResultAsync<T extends object>(
    ...params: SQLiteVariadicBindParams
  ): Promise<SQLiteExecuteAsyncResult<Array<T[keyof T]>>>
  async executeForRawResultAsync<T extends object>(
    ...params: Array<unknown>
  ): Promise<SQLiteExecuteAsyncResult<Array<T[keyof T]>>> {
    const record = await call('statementExecute', (remote) =>
      remote.statementExecute(this.nativeStatement, normalizeParams(params), true),
    )
    return createExecuteResult<Array<T[keyof T]>>(record)
  }

  getColumnNamesAsync(): Promise<Array<string>> {
    return call('columnNames', (remote) => remote.columnNames(this.nativeStatement))
  }

  finalizeAsync(): Promise<void> {
    statementRegistry.unregister(this)
    return call('finalize', (remote) => remote.finalize(this.nativeStatement))
  }

  /** Unavailable: use `executeAsync()` */
  executeSync<T>(..._params: Array<unknown>): SQLiteExecuteSyncResult<T> {
    throw unavailable('executeSync')
  }

  /** Unavailable: use `executeForRawResultAsync()` */
  executeForRawResultSync<T extends object>(
    ..._params: Array<unknown>
  ): SQLiteExecuteSyncResult<Array<T[keyof T]>> {
    throw unavailable('executeForRawResultSync')
  }

  /** Unavailable: use `getColumnNamesAsync()` */
  getColumnNamesSync(): Array<string> {
    throw unavailable('getColumnNamesSync')
  }

  /** Unavailable: use `finalizeAsync()` */
  finalizeSync(): void {
    throw unavailable('finalizeSync')
  }
}

type SQLiteTaggedQueryResult<T> = [unknown] extends [T]
  ? Array<unknown> | SQLiteRunResult
  : Array<T>

/** Query of the `sql` template: rows for statements with columns, otherwise the run result */
export class SQLiteTaggedQuery<T = unknown> implements PromiseLike<SQLiteTaggedQueryResult<T>> {
  readonly #database: SQLiteDatabase
  readonly #source: string
  readonly #params: Array<SQLiteBindValue>

  constructor(database: SQLiteDatabase, strings: TemplateStringsArray, values: Array<unknown>) {
    this.#database = database
    this.#source = strings.join('?')
    this.#params = values as Array<SQLiteBindValue>
  }

  #execute(raw: boolean): Promise<SQLiteExecuteRecord> {
    return call('execute', (remote) =>
      remote.execute(
        this.#database.nativeDatabase,
        this.#source,
        normalizeParams([this.#params]),
        raw,
      ),
    )
  }

  // biome-ignore lint/suspicious/noThenProperty: awaiting the query runs it, as in Expo
  then<TResult1 = SQLiteTaggedQueryResult<T>, TResult2 = never>(
    onfulfilled?: ((value: SQLiteTaggedQueryResult<T>) => TResult1 | PromiseLike<TResult1>) | null,
    // biome-ignore lint/suspicious/noExplicitAny: PromiseLike signature
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null,
  ): PromiseLike<TResult1 | TResult2> {
    return this.#execute(false)
      .then(({ columns, rows, lastInsertRowId, changes }) =>
        columns.length > 0 ? rows : { lastInsertRowId, changes },
      )
      .then(onfulfilled as (value: unknown) => TResult1, onrejected)
  }

  // biome-ignore lint/suspicious/noExplicitAny: Expo's signature
  async values(): Promise<Array<Array<any>>> {
    // biome-ignore lint/suspicious/noExplicitAny: Expo's signature
    return (await this.#execute(true)).rows as Array<Array<any>>
  }

  first(): Promise<T | null> {
    return this.#database.getFirstAsync<T>(this.#source, this.#params)
  }

  each(): AsyncIterableIterator<T> {
    return this.#database.getEachAsync<T>(this.#source, this.#params)
  }

  /** Unavailable: await the query */
  allSync(): SQLiteTaggedQueryResult<T> {
    throw unavailable('allSync')
  }

  /** Unavailable: use `values()` */
  // biome-ignore lint/suspicious/noExplicitAny: Expo's signature
  valuesSync(): Array<Array<any>> {
    throw unavailable('valuesSync')
  }

  /** Unavailable: use `first()` */
  firstSync(): T | null {
    throw unavailable('firstSync')
  }

  /** Unavailable: use `each()` */
  eachSync(): IterableIterator<T> {
    throw unavailable('eachSync')
  }
}

/** Unavailable: sessions are not supported */
export class SQLiteSession {
  constructor() {
    throw unavailable('SQLiteSession')
  }
}

/** A connection to a database granted to this window in `attach()`, closed by `closeAsync()` or when collected */
export class SQLiteDatabase {
  readonly databasePath: string
  readonly options: SQLiteOpenOptions
  /** Id of the connection */
  readonly nativeDatabase: number
  readonly #databaseName: string

  constructor(
    databasePath: string,
    options: SQLiteOpenOptions,
    nativeDatabase: number,
    databaseName: string = databasePath,
  ) {
    this.databasePath = databasePath
    this.options = options
    this.nativeDatabase = nativeDatabase
    this.#databaseName = databaseName
    databaseRegistry.register(this, nativeDatabase, this)
  }

  isInTransactionAsync(): Promise<boolean> {
    return call('isInTransaction', (remote) => remote.isInTransaction(this.nativeDatabase))
  }

  closeAsync(): Promise<void> {
    databaseRegistry.unregister(this)
    return call('close', (remote) => remote.close(this.nativeDatabase))
  }

  execAsync(source: string): Promise<void> {
    return call('exec', (remote) => remote.exec(this.nativeDatabase, source))
  }

  /** Unavailable */
  serializeAsync(_databaseName?: string): Promise<Uint8Array> {
    return Promise.reject(unavailable('serializeAsync'))
  }

  async prepareAsync(source: string): Promise<SQLiteStatement> {
    const statement = await call('prepare', (remote) => remote.prepare(this.nativeDatabase, source))
    return new SQLiteStatement(this.nativeDatabase, statement)
  }

  /** Unavailable */
  createSessionAsync(_dbName?: string): Promise<SQLiteSession> {
    return Promise.reject(unavailable('createSessionAsync'))
  }

  /** Unavailable: extension loading is disabled */
  loadExtensionAsync(_libPath: string, _entryPoint?: string): Promise<void> {
    return Promise.reject(unavailable('loadExtensionAsync'))
  }

  /** Runs `task` between `BEGIN` and `COMMIT`, `ROLLBACK` when it throws */
  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    try {
      await this.execAsync('BEGIN')
      await task()
      await this.execAsync('COMMIT')
    } catch (error) {
      try {
        await this.execAsync('ROLLBACK')
      } catch {}
      throw error
    }
  }

  /** Runs `task` in a transaction on a new connection, so other queries are not part of it */
  async withExclusiveTransactionAsync(task: (txn: SQLiteDatabase) => Promise<void>): Promise<void> {
    const transaction = await openDatabaseAsync(this.#databaseName, {
      ...this.options,
      useNewConnection: true,
    })
    let failure: { error: unknown } | null = null
    try {
      await transaction.execAsync('BEGIN')
      await task(transaction)
      await transaction.execAsync('COMMIT')
    } catch (error) {
      try {
        await transaction.execAsync('ROLLBACK')
      } catch {}
      failure = { error }
    } finally {
      await transaction.closeAsync()
    }
    if (failure != null) {
      throw failure.error
    }
  }

  sql = <T = unknown>(
    strings: TemplateStringsArray,
    ...values: Array<unknown>
  ): SQLiteTaggedQuery<T> => new SQLiteTaggedQuery<T>(this, strings, values)

  runAsync(source: string, params: SQLiteBindParams): Promise<SQLiteRunResult>
  runAsync(source: string, ...params: SQLiteVariadicBindParams): Promise<SQLiteRunResult>
  runAsync(source: string, ...params: Array<unknown>): Promise<SQLiteRunResult> {
    return call('run', (remote) => remote.run(this.nativeDatabase, source, normalizeParams(params)))
  }

  getFirstAsync<T>(source: string, params: SQLiteBindParams): Promise<T | null>
  getFirstAsync<T>(source: string, ...params: SQLiteVariadicBindParams): Promise<T | null>
  getFirstAsync<T>(source: string, ...params: Array<unknown>): Promise<T | null> {
    return call('getFirst', (remote) =>
      remote.getFirst(this.nativeDatabase, source, normalizeParams(params)),
    ) as Promise<T | null>
  }

  /** Reads all the rows, then yields them */
  getEachAsync<T>(source: string, params: SQLiteBindParams): AsyncIterableIterator<T>
  getEachAsync<T>(source: string, ...params: SQLiteVariadicBindParams): AsyncIterableIterator<T>
  async *getEachAsync<T>(source: string, ...params: Array<unknown>): AsyncIterableIterator<T> {
    const rows = await call('getAll', (remote) =>
      remote.getAll(this.nativeDatabase, source, normalizeParams(params)),
    )
    yield* rows as Array<T>
  }

  getAllAsync<T>(source: string, params: SQLiteBindParams): Promise<Array<T>>
  getAllAsync<T>(source: string, ...params: SQLiteVariadicBindParams): Promise<Array<T>>
  getAllAsync<T>(source: string, ...params: Array<unknown>): Promise<Array<T>> {
    return call('getAll', (remote) =>
      remote.getAll(this.nativeDatabase, source, normalizeParams(params)),
    ) as Promise<Array<T>>
  }

  /** Unavailable: use `isInTransactionAsync()` */
  isInTransactionSync(): boolean {
    throw unavailable('isInTransactionSync')
  }

  /** Unavailable */
  interruptSync(): void {
    throw unavailable('interruptSync')
  }

  /** Unavailable: use `closeAsync()` */
  closeSync(): void {
    throw unavailable('closeSync')
  }

  /** Unavailable: use `execAsync()` */
  execSync(_source: string): void {
    throw unavailable('execSync')
  }

  /** Unavailable */
  serializeSync(_databaseName?: string): Uint8Array {
    throw unavailable('serializeSync')
  }

  /** Unavailable: use `prepareAsync()` */
  prepareSync(_source: string): SQLiteStatement {
    throw unavailable('prepareSync')
  }

  /** Unavailable */
  createSessionSync(_dbName?: string): SQLiteSession {
    throw unavailable('createSessionSync')
  }

  /** Unavailable: extension loading is disabled */
  loadExtensionSync(_libPath: string, _entryPoint?: string): void {
    throw unavailable('loadExtensionSync')
  }

  /** Unavailable: use `withTransactionAsync()` */
  withTransactionSync(_task: () => void): void {
    throw unavailable('withTransactionSync')
  }

  /** Unavailable: use `runAsync()` */
  runSync(_source: string, ..._params: Array<unknown>): SQLiteRunResult {
    throw unavailable('runSync')
  }

  /** Unavailable: use `getFirstAsync()` */
  getFirstSync<T>(_source: string, ..._params: Array<unknown>): T | null {
    throw unavailable('getFirstSync')
  }

  /** Unavailable: use `getEachAsync()` */
  getEachSync<T>(_source: string, ..._params: Array<unknown>): IterableIterator<T> {
    throw unavailable('getEachSync')
  }

  /** Unavailable: use `getAllAsync()` */
  getAllSync<T>(_source: string, ..._params: Array<unknown>): Array<T> {
    throw unavailable('getAllSync')
  }
}

/**
 * Opens `databaseName`, a name granted to this window in `attach()` or `:memory:`; databases live
 * in `defaultDatabaseDirectory`, `directory` is unavailable
 */
export async function openDatabaseAsync(
  databaseName: string,
  options?: SQLiteOpenOptions,
  directory?: string,
): Promise<SQLiteDatabase> {
  if (directory != null) {
    throw unavailable('openDatabaseAsync', 'the "directory" argument is not supported')
  }
  const openOptions = options ?? {}
  const connection = await call('open', (remote) => remote.open(databaseName, openOptions))
  return new SQLiteDatabase(createDatabasePath(databaseName), openOptions, connection, databaseName)
}

/** Unavailable: use `openDatabaseAsync()` */
export function openDatabaseSync(
  _databaseName: string,
  _options?: SQLiteOpenOptions,
  _directory?: string,
): SQLiteDatabase {
  throw unavailable('openDatabaseSync')
}

/** Unavailable */
export function deserializeDatabaseAsync(
  _serializedData: Uint8Array,
  _options?: SQLiteOpenOptions,
): Promise<SQLiteDatabase> {
  return Promise.reject(unavailable('deserializeDatabaseAsync'))
}

/** Unavailable */
export function deserializeDatabaseSync(
  _serializedData: Uint8Array,
  _options?: SQLiteOpenOptions,
): SQLiteDatabase {
  throw unavailable('deserializeDatabaseSync')
}

/** Deletes a granted database, rejecting while a connection has it open */
export async function deleteDatabaseAsync(databaseName: string, directory?: string): Promise<void> {
  if (directory != null) {
    throw unavailable('deleteDatabaseAsync', 'the "directory" argument is not supported')
  }
  await call('deleteDatabase', (remote) => remote.deleteDatabase(databaseName))
}

/** Unavailable: use `deleteDatabaseAsync()` */
export function deleteDatabaseSync(_databaseName: string, _directory?: string): void {
  throw unavailable('deleteDatabaseSync')
}

type BackupOptions = {
  sourceDatabase: SQLiteDatabase
  sourceDatabaseName?: string
  destDatabase: SQLiteDatabase
  destDatabaseName?: string
}

/** Unavailable */
export function backupDatabaseAsync(_options: BackupOptions): Promise<void> {
  return Promise.reject(unavailable('backupDatabaseAsync'))
}

/** Unavailable */
export function backupDatabaseSync(_options: BackupOptions): void {
  throw unavailable('backupDatabaseSync')
}

/**
 * Listens to writes on databases this window opened with `enableChangeListener`, made through this
 * module by any window, or by the kv-store
 */
export function addDatabaseChangeListener(
  listener: (event: DatabaseChangeEvent) => void,
): EventSubscription {
  const remote = getRemote()
  if (remote == null) {
    throw unavailable('addDatabaseChangeListener', 'enable "sqlite" in attach()')
  }
  return { remove: remote.addChangeListener(listener) }
}

export interface SQLiteWebOptions {
  [option: string]: unknown
}

/** Unavailable: web only */
export function configureWeb(_options: SQLiteWebOptions): void {
  throw unavailable('configureWeb')
}

export interface SQLiteProviderAssetSource {
  assetId: number
  forceOverwrite?: boolean
}

export interface SQLiteProviderProps {
  databaseName: string
  /** Unavailable */
  directory?: string
  options?: SQLiteOpenOptions
  /** Unavailable */
  assetSource?: SQLiteProviderAssetSource
  children: ReactNode
  onInit?: (db: SQLiteDatabase) => Promise<void>
  onError?: (error: Error) => void
  useSuspense?: boolean
}

/** Unavailable */
export function importDatabaseFromAssetAsync(
  _databaseName: string,
  _assetSource: SQLiteProviderAssetSource,
  _directory?: string,
): Promise<void> {
  return Promise.reject(unavailable('importDatabaseFromAssetAsync'))
}

export function deepEqual(
  // biome-ignore lint/suspicious/noExplicitAny: Expo's signature
  a: { [key: string]: any } | undefined,
  // biome-ignore lint/suspicious/noExplicitAny: Expo's signature
  b: { [key: string]: any } | undefined,
): boolean {
  if (a === b) {
    return true
  }
  if (a == null || b == null || typeof a !== 'object' || typeof b !== 'object') {
    return false
  }
  return (
    Object.keys(a).length === Object.keys(b).length &&
    Object.keys(a).every((key) => deepEqual(a[key], b[key]))
  )
}

const SQLiteContext = createContext<SQLiteDatabase | null>(null)

type OpenProps = Pick<
  SQLiteProviderProps,
  'databaseName' | 'directory' | 'options' | 'assetSource' | 'onInit'
>

async function openDatabaseWithInitAsync({
  databaseName,
  directory,
  options,
  assetSource,
  onInit,
}: OpenProps): Promise<SQLiteDatabase> {
  if (assetSource != null) {
    await importDatabaseFromAssetAsync(databaseName, assetSource, directory)
  }
  const database = await openDatabaseAsync(databaseName, options, directory)
  if (onInit != null) {
    await onInit(database)
  }
  return database
}

function useDeepStableValue<T>(value: T): T {
  const ref = useRef(value)
  if (!deepEqual(ref.current as object | undefined, value as object | undefined)) {
    ref.current = value
  }
  return ref.current
}

let suspenseDatabase: (OpenProps & { promise: Promise<SQLiteDatabase> }) | null = null

function getSuspenseDatabase(props: OpenProps): Promise<SQLiteDatabase> {
  const current = suspenseDatabase
  if (
    current != null &&
    current.databaseName === props.databaseName &&
    current.directory === props.directory &&
    current.options === props.options &&
    current.assetSource === props.assetSource &&
    current.onInit === props.onInit
  ) {
    return current.promise
  }
  const promise =
    current == null
      ? openDatabaseWithInitAsync(props)
      : current.promise
          .then(
            (db) => db.closeAsync(),
            () => {},
          )
          .then(() => openDatabaseWithInitAsync(props))
  suspenseDatabase = { ...props, promise }
  return promise
}

function SQLiteProviderSuspense({ children, ...props }: Omit<SQLiteProviderProps, 'onError'>) {
  const options = useDeepStableValue(props.options)
  const assetSource = useDeepStableValue(props.assetSource)
  const database = use(getSuspenseDatabase({ ...props, options, assetSource }))
  return createElement(SQLiteContext.Provider, { value: database }, children)
}

function SQLiteProviderNonSuspense({
  children,
  onError,
  ...props
}: Omit<SQLiteProviderProps, 'useSuspense'>) {
  const [database, setDatabase] = useState<SQLiteDatabase | null>(null)
  const [error, setError] = useState<Error | null>(null)
  const options = useDeepStableValue(props.options)
  const assetSource = useDeepStableValue(props.assetSource)
  const { databaseName, directory, onInit } = props

  useEffect(() => {
    let opened: SQLiteDatabase | null = null
    let cancelled = false
    openDatabaseWithInitAsync({ databaseName, directory, options, assetSource, onInit }).then(
      (db) => {
        opened = db
        if (cancelled) {
          void db.closeAsync()
        } else {
          setDatabase(db)
        }
      },
      (reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason : new Error(String(reason)))
        }
      },
    )
    return () => {
      cancelled = true
      setDatabase(null)
      void opened?.closeAsync()
    }
  }, [databaseName, directory, options, assetSource, onInit])

  if (error != null) {
    const handler =
      onError ??
      ((reason: Error) => {
        throw reason
      })
    handler(error)
  }
  if (database == null) {
    return null
  }
  return createElement(SQLiteContext.Provider, { value: database }, children)
}

/** Opens a database for `useSQLiteContext()` in its children, rendering them once open */
export const SQLiteProvider: NamedExoticComponent<SQLiteProviderProps> = memo(
  function SQLiteProvider({ onError, useSuspense = false, ...props }: SQLiteProviderProps) {
    if (onError != null && useSuspense) {
      throw new Error('Cannot use `onError` with `useSuspense`, use error boundaries instead.')
    }
    return useSuspense
      ? createElement(SQLiteProviderSuspense, props)
      : createElement(SQLiteProviderNonSuspense, { ...props, onError })
  },
  (previous, next) =>
    previous.databaseName === next.databaseName &&
    deepEqual(previous.options, next.options) &&
    deepEqual(previous.assetSource, next.assetSource) &&
    previous.directory === next.directory &&
    previous.onInit === next.onInit &&
    previous.onError === next.onError &&
    previous.useSuspense === next.useSuspense &&
    previous.children === next.children,
)

/** The database of the closest `SQLiteProvider` */
export function useSQLiteContext(): SQLiteDatabase {
  const context = useContext(SQLiteContext)
  if (context == null) {
    throw new Error('useSQLiteContext must be used within a <SQLiteProvider>')
  }
  return context
}
