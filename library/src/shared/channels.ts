export type ModuleName =
  | 'alert'
  | 'appearance'
  | 'application'
  | 'appState'
  | 'clipboard'
  | 'device'
  | 'keepAwake'
  | 'linking'
  | 'localization'
  | 'notifications'
  | 'print'
  | 'screenCapture'
  | 'secureStore'
  | 'sqlite'

export function channel(module: ModuleName, method: string): string {
  return `rne:${module}:${method}`
}

/**
 * Channels of synchronous messages: a synchronous message without any main process listener
 * blocks the renderer, so `attach()` installs a fallback replying `null` to windows not attached
 * with the module
 */
export const SYNC_CHANNELS: ReadonlyArray<string> = [
  channel('application', 'constants'),
  channel('device', 'constants'),
  channel('notifications', 'lastResponse'),
  channel('localization', 'systemLanguages'),
  channel('sqlite', 'constants'),
  channel('sqlite', 'kvSync'),
]
