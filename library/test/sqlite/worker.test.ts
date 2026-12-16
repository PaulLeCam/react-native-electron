import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'

import { createSQLiteClient, type SQLiteClient } from '../../src/main/sqlite/client.js'
import { startWorker } from '../../src/main/sqlite/startWorker.js'

let client: SQLiteClient

afterEach(async () => {
  await client.close()
})

function createClient(): SQLiteClient {
  const directory = mkdtempSync(join(tmpdir(), 'rne-worker-'))
  client = createSQLiteClient(() => startWorker(directory, 0))
  return client
}

describe('SQLite worker', () => {
  test('answers requests', async () => {
    const client = createClient()
    const connection = await client.request<number>({
      op: 'open',
      owner: 1,
      name: 'app.db',
      enableChangeListener: false,
    })
    await client.request({ op: 'exec', connection, source: 'CREATE TABLE t (a)' })
    await client.request({ op: 'run', connection, source: 'INSERT INTO t VALUES (?)', params: [1] })
    await expect(
      client.request({ op: 'getAll', connection, source: 'SELECT a FROM t', params: [] }),
    ).resolves.toEqual([{ a: 1 }])
  })

  test('round-trips blobs through the worker', async () => {
    const client = createClient()
    const connection = await client.request<number>({
      op: 'open',
      owner: 1,
      name: ':memory:',
      enableChangeListener: false,
    })
    await client.request({ op: 'exec', connection, source: 'CREATE TABLE t (a, b)' })
    await client.request({
      op: 'run',
      connection,
      source: 'INSERT INTO t VALUES (?, ?)',
      params: [new Uint8Array([0, 255, 1]), null],
    })
    const row = await client.request<{ a: Uint8Array; b: null }>({
      op: 'getFirst',
      connection,
      source: 'SELECT a, b FROM t',
      params: [],
    })
    expect(row.a).toBeInstanceOf(Uint8Array)
    expect([...row.a]).toEqual([0, 255, 1])
    expect(row.b).toBeNull()
  })
})
