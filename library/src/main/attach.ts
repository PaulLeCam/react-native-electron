import type { IpcMain, IpcMainEvent, IpcMainInvokeEvent, WebContents } from 'electron'

import { type ModuleName, SYNC_CHANNELS } from '../shared/channels.js'
import type { SyncReply } from '../types.js'
import { isAllowedSender, normalizeOrigin, type Origins } from './origins.js'
import { isValidDatabaseName } from './sqlite/names.js'

export type SQLiteModuleOptions = {
  /** Database names this window may open, files in `<userData>/SQLite/` */
  databases: ReadonlyArray<string>
}

export type ModuleOptions = { [Name in Exclude<ModuleName, 'sqlite'>]: true } & {
  sqlite: SQLiteModuleOptions
}

export type AttachOptions = {
  origins: Origins
  modules: Partial<ModuleOptions>
}

export type ModuleContext = {
  webContents: WebContents
  origins: Origins
  handle(
    channel: string,
    listener: (event: IpcMainInvokeEvent, ...args: Array<unknown>) => unknown,
  ): void
  /** Handle a synchronous message, replying with a `SyncReply` */
  onSync(channel: string, listener: (event: IpcMainEvent, ...args: Array<unknown>) => unknown): void
}

const NOT_ALLOWED = 'react-native-electron: sender not allowed'

export type ModuleRegistry = {
  [Name in ModuleName]: (context: ModuleContext, options: ModuleOptions[Name]) => void
}

export type AttachFunction = (webContents: WebContents, options: AttachOptions) => void

export type CreateAttachOptions = {
  /** Used to install the fallback listeners of synchronous channels */
  ipcMain?: Pick<IpcMain, 'on'>
  syncChannels?: ReadonlyArray<string>
}

function validateSQLiteOptions(options: unknown): void {
  const databases = (options as SQLiteModuleOptions | null)?.databases
  if (
    !Array.isArray(databases) ||
    databases.length === 0 ||
    !databases.every((name) => isValidDatabaseName(name))
  ) {
    throw new Error('react-native-electron: invalid "sqlite" databases')
  }
}

function validateOrigins(origins: Origins): void {
  if (origins === '*') {
    return
  }
  if (!Array.isArray(origins) || origins.length === 0) {
    throw new Error(
      'react-native-electron: "origins" must be a non-empty array of URLs, or "*" to allow any origin',
    )
  }
  for (const origin of origins) {
    if (normalizeOrigin(origin) == null) {
      throw new Error(`react-native-electron: invalid origin "${origin}"`)
    }
  }
}

export function createAttach(
  registry: ModuleRegistry,
  { ipcMain, syncChannels = SYNC_CHANNELS }: CreateAttachOptions = {},
): AttachFunction {
  const attached = new WeakSet<WebContents>()
  // webContents with a listener for each synchronous channel
  const syncListeners = new Map<string, WeakSet<WebContents>>(
    syncChannels.map((channel) => [channel, new WeakSet()]),
  )
  let fallbackInstalled = false

  function installSyncFallback(): void {
    if (fallbackInstalled || ipcMain == null) {
      return
    }
    fallbackInstalled = true
    for (const [channel, listeners] of syncListeners) {
      ipcMain.on(channel, (event) => {
        if (!listeners.has(event.sender)) {
          event.returnValue = null
        }
      })
    }
  }

  return function attach(webContents, { origins, modules }) {
    if (attached.has(webContents)) {
      throw new Error('react-native-electron: this webContents is already attached')
    }
    validateOrigins(origins)
    installSyncFallback()

    const context: ModuleContext = {
      webContents,
      origins,
      handle(channel, listener) {
        webContents.ipc.handle(channel, (event, ...args) => {
          if (!isAllowedSender(event, origins)) {
            throw new Error(NOT_ALLOWED)
          }
          return listener(event, ...args)
        })
      },
      onSync(channel, listener) {
        if (!syncChannels.includes(channel)) {
          // Without a fallback listener, windows without the module would hang on this channel
          throw new Error(`react-native-electron: "${channel}" is not a synchronous channel`)
        }
        let listeners = syncListeners.get(channel)
        if (listeners == null) {
          listeners = new WeakSet()
          syncListeners.set(channel, listeners)
        }
        listeners.add(webContents)
        webContents.ipc.on(channel, (event, ...args) => {
          let reply: SyncReply<unknown>
          if (isAllowedSender(event, origins)) {
            try {
              reply = { ok: true, value: listener(event, ...args) }
            } catch (error) {
              reply = { ok: false, error: error instanceof Error ? error.message : String(error) }
            }
          } else {
            reply = { ok: false, error: NOT_ALLOWED }
          }
          event.returnValue = reply
        })
      },
    }

    const enabledModules = Object.entries(modules).filter(([name, options]) =>
      name === 'sqlite' ? options != null : options === true,
    )
    for (const [name, options] of enabledModules) {
      if (!Object.hasOwn(registry, name)) {
        throw new Error(`react-native-electron: unknown module "${name}"`)
      }
      if (name === 'sqlite') {
        validateSQLiteOptions(options)
      }
    }

    attached.add(webContents)
    for (const [name, options] of enabledModules) {
      const register = registry[name as ModuleName] as (
        context: ModuleContext,
        options: unknown,
      ) => void
      register(context, options)
    }
  }
}
