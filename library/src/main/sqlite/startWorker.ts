import { Worker } from 'node:worker_threads'
import source from 'virtual:rne-sqlite-worker'

import type { WorkerLike } from './client.js'

export function startWorker(directory: string, firstId: number): WorkerLike {
  return new Worker(source, { eval: true, workerData: { directory, firstId } })
}
