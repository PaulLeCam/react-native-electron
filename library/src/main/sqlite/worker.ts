import { parentPort, workerData } from 'node:worker_threads'

import { createEngine } from './engine.js'
import type { EngineEvent, EngineRequest, EngineResponse } from './protocol.js'

const port = parentPort
if (port == null) {
  throw new Error('The SQLite worker must run in a worker thread')
}

const engine = createEngine(
  workerData.directory,
  (change, connection) => {
    port.postMessage({ event: 'change', change, connection } satisfies EngineEvent)
  },
  workerData.firstId,
)

port.on('message', ({ id, request }: { id: number; request: EngineRequest }) => {
  let response: EngineResponse
  try {
    response = { id, ok: true, value: engine.handle(request) }
  } catch (error) {
    response = { id, ok: false, error: error instanceof Error ? error.message : String(error) }
  }
  port.postMessage(response)
})
