import type { DatabaseChange, EngineEvent, EngineRequest, EngineResponse } from './protocol.js'

export type WorkerLike = {
  postMessage(message: unknown): void
  // biome-ignore lint/suspicious/noExplicitAny: matches the Worker listener signature
  on(event: 'message' | 'error' | 'exit', listener: (value: any) => void): void
  terminate(): Promise<number>
}

export type SQLiteClient = {
  request<T = unknown>(request: EngineRequest): Promise<T>
  onChange(listener: ChangeListener): () => void
  /** Called when the worker stops: its connections and statements are gone */
  onStop(listener: () => void): () => void
  close(): Promise<void>
}

export type ChangeListener = (change: DatabaseChange, connection?: number) => void

type Pending = { resolve(value: unknown): void; reject(error: Error): void }

/** Range of connection and statement ids of each worker */
const WORKER_ID_RANGE = 2 ** 32

/** `start(firstId)`: starts a worker numbering its connections and statements after `firstId` */
export function createSQLiteClient(start: (firstId: number) => WorkerLike): SQLiteClient {
  const listeners = new Set<ChangeListener>()
  const stopListeners = new Set<() => void>()
  let worker: WorkerLike | null = null
  let pending = new Map<number, Pending>()
  let lastId = 0
  let started = 0

  function stop(current: WorkerLike, error: Error): void {
    if (worker !== current) {
      return
    }
    worker = null
    const rejected = pending
    pending = new Map()
    for (const { reject } of rejected.values()) {
      reject(error)
    }
    for (const listener of stopListeners) {
      listener()
    }
  }

  function getWorker(): WorkerLike {
    if (worker != null) {
      return worker
    }
    const current = start(started++ * WORKER_ID_RANGE)
    worker = current
    current.on('message', (message: EngineResponse | EngineEvent) => {
      if ('event' in message) {
        for (const listener of listeners) {
          listener(message.change, message.connection)
        }
        return
      }
      const request = pending.get(message.id)
      if (request == null) {
        return
      }
      pending.delete(message.id)
      if (message.ok) {
        request.resolve(message.value)
      } else {
        request.reject(new Error(message.error))
      }
    })
    current.on('error', () => stop(current, new Error('SQLite worker stopped')))
    current.on('exit', () => stop(current, new Error('SQLite worker stopped')))
    return current
  }

  return {
    request<T>(request: EngineRequest): Promise<T> {
      const target = getWorker()
      const id = ++lastId
      return new Promise<T>((resolve, reject) => {
        pending.set(id, { resolve: resolve as (value: unknown) => void, reject })
        target.postMessage({ id, request })
      })
    },
    onStop(listener) {
      stopListeners.add(listener)
      return () => {
        stopListeners.delete(listener)
      }
    },
    onChange(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    async close() {
      const current = worker
      if (current != null) {
        stop(current, new Error('SQLite worker stopped'))
        await current.terminate()
      }
    },
  }
}
