export type BindValue = string | number | boolean | null | Uint8Array
export type BindParams = Array<BindValue> | Record<string, BindValue>

export type RunResult = { lastInsertRowId: number; changes: number }

/** `rows` are arrays of values when `raw`, empty for statements without columns */
export type ExecuteResult = RunResult & { columns: Array<string>; rows: Array<unknown> }

export type DatabaseChange = {
  databaseName: string
  databaseFilePath: string
  tableName: string
  rowId: number
}

type Query = { connection: number; source: string; params: BindParams }
type StatementQuery = { statement: number; params: BindParams }

export type EngineRequest =
  | { op: 'open'; owner: number; name: string; enableChangeListener: boolean }
  | { op: 'close'; connection: number }
  | { op: 'closeOwner'; owner: number }
  | { op: 'exec'; connection: number; source: string }
  | ({ op: 'run' } & Query)
  | ({ op: 'getAll' } & Query)
  | ({ op: 'getFirst' } & Query)
  | { op: 'prepare'; connection: number; source: string }
  | ({ op: 'execute'; raw: boolean } & Query)
  | ({ op: 'statementExecute'; raw: boolean } & StatementQuery)
  | { op: 'columnNames'; statement: number }
  | { op: 'finalize'; statement: number }
  | { op: 'isInTransaction'; connection: number }
  | { op: 'deleteDatabase'; name: string }

export type EngineResponse =
  { id: number; ok: true; value: unknown } | { id: number; ok: false; error: string }

/** `connection`: the id of the connection that wrote */
export type EngineEvent = { event: 'change'; change: DatabaseChange; connection: number }
