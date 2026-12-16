import { join } from 'node:path'
import { app } from 'electron'

import { type ChangeListener, createSQLiteClient, type SQLiteClient } from './client.js'
import { KVStore } from './kvStore.js'
import type { DatabaseChange } from './protocol.js'
import { startWorker } from './startWorker.js'

const changeListeners = new Set<ChangeListener>()
const stopListeners = new Set<() => void>()
let client: SQLiteClient | null = null
const kvStores = new Map<string, KVStore>()

export function getDatabaseDirectory(): string {
  return join(app.getPath('userData'), 'SQLite')
}

/** The client of the worker owning the connections of pages, started on its first request */
export function getSQLiteClient(): SQLiteClient {
  if (client == null) {
    client = createSQLiteClient((firstId) => startWorker(getDatabaseDirectory(), firstId))
    client.onChange(emitDatabaseChange)
    client.onStop(() => {
      for (const listener of stopListeners) {
        listener()
      }
    })
  }
  return client
}

/** `connection`: the worker connection that wrote, absent for writes made by main */
export function emitDatabaseChange(change: DatabaseChange, connection?: number): void {
  for (const listener of changeListeners) {
    listener(change, connection)
  }
}

/** The kv-store of `name` on main's own connection, shared by sync calls of pages and main */
export function getKVStore(name: string): KVStore {
  let store = kvStores.get(name)
  if (store == null) {
    store = new KVStore(getDatabaseDirectory(), name, (change) => emitDatabaseChange(change))
    kvStores.set(name, store)
  }
  return store
}

/** Closes main's connection to the kv-store of `name`, reopened on its next use */
export function closeKVStore(name: string): void {
  kvStores.get(name)?.close()
}

/** Called when the worker stops, closing the connections of pages */
export function onSQLiteWorkerStop(listener: () => void): () => void {
  stopListeners.add(listener)
  return () => {
    stopListeners.delete(listener)
  }
}

export function onDatabaseChange(listener: ChangeListener): () => void {
  changeListeners.add(listener)
  return () => {
    changeListeners.delete(listener)
  }
}
