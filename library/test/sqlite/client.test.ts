import { EventEmitter } from 'node:events'
import { describe, expect, test, vi } from 'vitest'

import { createSQLiteClient, type WorkerLike } from '../../src/main/sqlite/client.js'

class FakeWorker extends EventEmitter {
  messages: Array<{ id: number; request: unknown }> = []
  postMessage(message: { id: number; request: unknown }): void {
    this.messages.push(message)
  }
  terminate = vi.fn(async () => 0)
  reply(index: number, value: unknown): void {
    this.emit('message', { id: this.messages[index].id, ok: true, value })
  }
}

function setup() {
  const workers: Array<FakeWorker> = []
  const start = vi.fn(() => {
    const worker = new FakeWorker()
    workers.push(worker)
    return worker as unknown as WorkerLike
  })
  return { client: createSQLiteClient(start), start, workers }
}

describe('createSQLiteClient()', () => {
  test('starts the worker on the first request', () => {
    const { client, start } = setup()
    expect(start).not.toHaveBeenCalled()
    void client.request({ op: 'close', connection: 1 })
    expect(start).toHaveBeenCalledOnce()
  })

  test('matches responses to requests', async () => {
    const { client, workers } = setup()
    const first = client.request({ op: 'isInTransaction', connection: 1 })
    const second = client.request({ op: 'isInTransaction', connection: 2 })
    workers[0].reply(1, 'second')
    workers[0].reply(0, 'first')
    await expect(first).resolves.toBe('first')
    await expect(second).resolves.toBe('second')
  })

  test("rejects with the worker's error message", async () => {
    const { client, workers } = setup()
    const pending = client.request({ op: 'close', connection: 1 })
    workers[0].emit('message', {
      id: workers[0].messages[0].id,
      ok: false,
      error: 'database is locked',
    })
    await expect(pending).rejects.toThrow('database is locked')
  })

  test('rejects pending requests and restarts after the worker exits', async () => {
    const { client, start, workers } = setup()
    const pending = client.request({ op: 'close', connection: 1 })
    workers[0].emit('exit', 1)
    await expect(pending).rejects.toThrow('SQLite worker stopped')
    void client.request({ op: 'close', connection: 1 })
    expect(start).toHaveBeenCalledTimes(2)
  })

  test('gives each worker its own id range', async () => {
    const { client, start, workers } = setup()
    const pending = client.request({ op: 'close', connection: 1 })
    workers[0].emit('exit', 1)
    await expect(pending).rejects.toThrow('SQLite worker stopped')
    void client.request({ op: 'close', connection: 1 })
    expect(start.mock.calls).toEqual([[0], [2 ** 32]])
  })

  test('notifies stop listeners when the worker exits', () => {
    const { client, workers } = setup()
    const listener = vi.fn()
    client.onStop(listener)
    void client.request({ op: 'close', connection: 1 }).catch(() => {})
    workers[0].emit('exit', 1)
    expect(listener).toHaveBeenCalledOnce()
  })

  test('forwards change events', () => {
    const { client, workers } = setup()
    const listener = vi.fn()
    client.onChange(listener)
    void client.request({ op: 'close', connection: 1 })
    const change = { databaseName: 'a.db', databaseFilePath: '/a.db', tableName: 't', rowId: 1 }
    workers[0].emit('message', { event: 'change', change, connection: 7 })
    expect(listener).toHaveBeenCalledWith(change, 7)
  })
})
