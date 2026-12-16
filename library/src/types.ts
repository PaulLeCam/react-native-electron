export type AlertType = 'none' | 'info' | 'error' | 'question' | 'warning'

export type ShowAlertConfig = {
  message: string
  buttons?: Array<string>
  detail?: string
  type?: AlertType
  /** Index of the button returned when the dialog is dismissed with Escape */
  cancelId?: number
}

export type DecryptedValue = {
  value: string
  /** Set when the value was encrypted again with a new key, to replace the stored one */
  encrypted?: string
}

export type AppStateStatus = 'active' | 'background' | 'inactive'

export type ClipboardImage = {
  /** Data URL */
  data: string
  size: { width: number; height: number }
}

export type SyncReply<T> = { ok: true; value: T } | { ok: false; error: string }

export type ApplicationConstants = {
  applicationName: string
  nativeApplicationVersion: string
}

export type DeviceConstants = {
  osName: string
  osVersion: string
  osBuildId: string
  deviceName: string
  totalMemory: number
  supportedCpuArchitectures: Array<string>
  brand: string | null
  manufacturer: string | null
}

export type PageMargins = {
  top: number
  right: number
  bottom: number
  left: number
}

export type PrintRequest = {
  html?: string
  uri?: string
  width?: number
  height?: number
  orientation?: 'portrait' | 'landscape'
  margins?: PageMargins
}

export type PrintToFileRequest = {
  html?: string
  width?: number
  height?: number
  margins?: PageMargins
  base64?: boolean
}

export type FilePrintResult = {
  uri: string
  numberOfPages: number
  base64?: string
}

export type NotificationContentInput = {
  title?: string | null
  subtitle?: string | null
  body?: string | null
  data?: Record<string, unknown>
  sound?: unknown
}

/** A trigger crossing IPC: dates are epoch milliseconds */
export type NotificationTriggerRequest =
  | null
  | { type: 'timeInterval'; seconds: number; repeats?: boolean }
  | { type: 'date'; date: number }

export type NotificationRequestRecord = {
  identifier: string
  content: NotificationContentInput
  trigger: NotificationTriggerRequest
}

export type NotificationRecord = {
  /** Epoch milliseconds */
  date: number
  request: NotificationRequestRecord
}

export type NotificationResponseRecord = {
  notification: NotificationRecord
  actionIdentifier: 'expo.modules.notifications.actions.DEFAULT'
}

export type NotificationBehaviorRecord = {
  shouldShowAlert?: boolean
  shouldShowBanner?: boolean
  shouldShowList?: boolean
  shouldPlaySound?: boolean
  shouldSetBadge?: boolean
}

export type NotificationEvents = {
  received: [record: NotificationRecord]
  response: [response: NotificationResponseRecord]
  handle: [requestId: string, record: NotificationRecord]
  handleError: [identifier: string]
}

export type ThemeSource = 'light' | 'dark' | 'system'

export type PlatformSelection = {
  win32?: unknown
  linux?: unknown
  darwin?: unknown
  electron?: unknown
  web?: unknown
  default?: unknown
}

export type SQLiteConstants = {
  defaultDatabaseDirectory: string
}

export type SQLiteOpenOptions = {
  enableChangeListener?: boolean
  useNewConnection?: boolean
  directory?: string
}

export type SQLiteBindValue = string | number | boolean | null | Uint8Array
export type SQLiteBindParams = Array<SQLiteBindValue> | Record<string, SQLiteBindValue>
export type SQLiteRunResult = { lastInsertRowId: number; changes: number }
export type SQLiteRow = Record<string, unknown>
export type SQLiteExecuteRecord = SQLiteRunResult & { columns: Array<string>; rows: Array<unknown> }

export type SQLiteChangeRecord = {
  databaseName: string
  databaseFilePath: string
  tableName: string
  rowId: number
}

export type KVSyncMethod =
  'getItem' | 'setItem' | 'removeItem' | 'getAllKeys' | 'clear' | 'getLength' | 'getKeyByIndex'

export type ReactNativeElectron = {
  platform: string
  alert: {
    show(config: ShowAlertConfig): Promise<number>
  }
  appearance: {
    setThemeSource(source: ThemeSource): Promise<void>
  }
  application: {
    getConstants(): SyncReply<ApplicationConstants> | undefined
  }
  device: {
    getConstants(): SyncReply<DeviceConstants> | undefined
    getUptime(): Promise<number>
  }
  notifications: {
    schedule(request: {
      identifier?: string
      content: NotificationContentInput
      trigger: unknown
    }): Promise<string>
    cancelScheduled(identifier: string): Promise<void>
    cancelAllScheduled(): Promise<void>
    getAllScheduled(): Promise<Array<NotificationRequestRecord>>
    getPresented(): Promise<Array<NotificationRecord>>
    dismiss(identifier: string): Promise<void>
    dismissAll(): Promise<void>
    isSupported(): Promise<boolean>
    getBadgeCount(): Promise<number>
    setBadgeCount(count: number): Promise<boolean>
    getLastResponse(): Promise<NotificationResponseRecord | null>
    getLastResponseSync(): SyncReply<NotificationResponseRecord | null> | undefined
    clearLastResponse(): Promise<void>
    setHasHandler(enabled: boolean): Promise<void>
    handled(requestId: string, behavior: NotificationBehaviorRecord | null): Promise<void>
    addListener<Event extends keyof NotificationEvents>(
      event: Event,
      listener: (...args: NotificationEvents[Event]) => void,
    ): () => void
  }
  print: {
    print(options: PrintRequest): Promise<void>
    printToFile(options: PrintToFileRequest): Promise<FilePrintResult>
  }
  sqlite: {
    open(name: string, options: SQLiteOpenOptions): Promise<number>
    close(connection: number): Promise<void>
    exec(connection: number, source: string): Promise<void>
    run(connection: number, source: string, params: SQLiteBindParams): Promise<SQLiteRunResult>
    getAll(connection: number, source: string, params: SQLiteBindParams): Promise<Array<SQLiteRow>>
    getFirst(
      connection: number,
      source: string,
      params: SQLiteBindParams,
    ): Promise<SQLiteRow | null>
    prepare(connection: number, source: string): Promise<number>
    execute(
      connection: number,
      source: string,
      params: SQLiteBindParams,
      raw: boolean,
    ): Promise<SQLiteExecuteRecord>
    statementExecute(
      statement: number,
      params: SQLiteBindParams,
      raw: boolean,
    ): Promise<SQLiteExecuteRecord>
    columnNames(statement: number): Promise<Array<string>>
    finalize(statement: number): Promise<void>
    isInTransaction(connection: number): Promise<boolean>
    deleteDatabase(name: string): Promise<void>
    getConstants(): SyncReply<SQLiteConstants> | undefined
    kvSync(name: string, method: KVSyncMethod, args: Array<unknown>): SyncReply<unknown> | undefined
    addChangeListener(listener: (change: SQLiteChangeRecord) => void): () => void
  }
  screenCapture: {
    isAvailable(): Promise<boolean>
    prevent(key: string): Promise<void>
    allow(key: string): Promise<void>
  }
  keepAwake: {
    activate(tag: string): Promise<void>
    deactivate(tag: string): Promise<void>
  }
  secureStore: {
    isAvailable(): Promise<boolean>
    encrypt(value: string): Promise<string>
    decrypt(encrypted: string): Promise<DecryptedValue>
  }
  localization: {
    getSystemLanguages(): SyncReply<Array<string>> | undefined
  }
  appState: {
    getState(): Promise<AppStateStatus>
    addChangeListener(listener: (state: AppStateStatus) => void): () => void
  }
  clipboard: {
    getText(format: 'plainText' | 'html'): Promise<string>
    setText(text: string, format: 'plainText' | 'html'): Promise<void>
    hasText(): Promise<boolean>
    getImage(options: {
      format: 'png' | 'jpeg'
      jpegQuality?: number
    }): Promise<ClipboardImage | null>
    setImage(base64Image: string): Promise<void>
    hasImage(): Promise<boolean>
  }
  linking: {
    addURLListener(listener: (url: string) => void): () => void
    getInitialURL(): Promise<string | null>
    openURL(url: string): Promise<void>
  }
}
