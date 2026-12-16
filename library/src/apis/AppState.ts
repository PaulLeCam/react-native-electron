import { useSyncExternalStore } from 'react'
import { AppState as WebAppState } from 'react-native-web'

import { callRemote } from '../renderer/remote.js'
import type { AppStateStatus } from '../types.js'

type Subscription = { remove(): void }
type ChangeHandler = (state: AppStateStatus) => void

export type AppStateEventDefinitions = {
  change: [state: AppStateStatus]
  memoryWarning: []
  blur: []
  focus: []
}

export type AppStateType = {
  readonly currentState: AppStateStatus
  readonly isAvailable: boolean
  addEventListener<K extends keyof AppStateEventDefinitions>(
    type: K,
    handler: (...args: AppStateEventDefinitions[K]) => void,
  ): Subscription
}

const handlers = new Set<ChangeHandler>()
// Set once the window is known to be attached with the `appState` module
let electronState: AppStateStatus | null = null
let webSubscription: Subscription | null = null

function emit(state: AppStateStatus): void {
  for (const handler of handlers) {
    handler(state)
  }
}

function subscribeToWeb(): void {
  if (webSubscription == null && electronState == null) {
    webSubscription = WebAppState.addEventListener('change', (state) => {
      if (electronState == null) {
        emit(state as AppStateStatus)
      }
    })
  }
}

const remote = typeof window === 'undefined' ? undefined : window.ReactNativeElectron?.appState
if (remote != null) {
  remote.addChangeListener((state) => {
    if (electronState != null && state !== electronState) {
      electronState = state
      emit(state)
    }
  })
  callRemote('appState', 'getState', () => remote.getState()).then(
    (state) => {
      const previous = WebAppState.currentState
      electronState = state
      webSubscription?.remove()
      webSubscription = null
      if (state !== previous) {
        emit(state)
      }
    },
    (error: unknown) => {
      if ((error as { code?: string }).code !== 'ERR_UNAVAILABLE') {
        console.warn('react-native-electron: failed to get the app state', error)
      }
    },
  )
}

/**
 * React Native's `AppState`. When the window is attached with the `appState` module, the state
 * follows the window: `active` when focused, `inactive` when visible but not focused,
 * `background` when minimized or hidden. Otherwise React Native for Web's behavior applies.
 */
export const AppState: AppStateType = {
  get currentState(): AppStateStatus {
    return electronState ?? (WebAppState.currentState as AppStateStatus)
  },
  get isAvailable(): boolean {
    return electronState != null || WebAppState.isAvailable
  },
  addEventListener<K extends keyof AppStateEventDefinitions>(
    type: K,
    eventHandler: (...args: AppStateEventDefinitions[K]) => void,
  ): Subscription {
    if (type === 'blur' || type === 'focus') {
      // React Native for Web does not support these events: use the window's
      const listener = () => {
        ;(eventHandler as () => void)()
      }
      window.addEventListener(type, listener)
      return {
        remove() {
          window.removeEventListener(type, listener)
        },
      }
    }
    const handler = eventHandler as ChangeHandler
    if (type !== 'change') {
      return WebAppState.addEventListener(type, eventHandler as never)
    }
    handlers.add(handler)
    subscribeToWeb()
    return {
      remove() {
        handlers.delete(handler)
      },
    }
  },
}

function subscribe(callback: () => void): () => void {
  const subscription = AppState.addEventListener('change', callback)
  return () => subscription.remove()
}

function getSnapshot(): AppStateStatus {
  return AppState.currentState
}

export function useAppState(): AppStateStatus {
  return useSyncExternalStore(subscribe, getSnapshot, () => 'active')
}
