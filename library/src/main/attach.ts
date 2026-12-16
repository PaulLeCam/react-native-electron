import type { IpcMainInvokeEvent, WebContents } from 'electron'

import type { ModuleName } from '../shared/channels.js'
import { isAllowedSender, normalizeOrigin, type Origins } from './origins.js'

export type AttachOptions = {
  origins: Origins
  modules: Partial<Record<ModuleName, true>>
}

export type ModuleContext = {
  webContents: WebContents
  origins: Origins
  handle(
    channel: string,
    listener: (event: IpcMainInvokeEvent, ...args: Array<unknown>) => unknown,
  ): void
}

export type ModuleRegistry = Record<ModuleName, (context: ModuleContext) => void>

export type AttachFunction = (webContents: WebContents, options: AttachOptions) => void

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

export function createAttach(registry: ModuleRegistry): AttachFunction {
  const attached = new WeakSet<WebContents>()

  return function attach(webContents, { origins, modules }) {
    if (attached.has(webContents)) {
      throw new Error('react-native-electron: this webContents is already attached')
    }
    validateOrigins(origins)

    const context: ModuleContext = {
      webContents,
      origins,
      handle(channel, listener) {
        webContents.ipc.handle(channel, (event, ...args) => {
          if (!isAllowedSender(event, origins)) {
            throw new Error('react-native-electron: sender not allowed')
          }
          return listener(event, ...args)
        })
      },
    }

    const enabledModules = Object.entries(modules).filter(([, enabled]) => enabled === true)
    for (const [name] of enabledModules) {
      if (!Object.hasOwn(registry, name)) {
        throw new Error(`react-native-electron: unknown module "${name}"`)
      }
    }

    attached.add(webContents)
    for (const [name] of enabledModules) {
      registry[name as ModuleName](context)
    }
  }
}
