import { fileURLToPath } from 'node:url'
import { build, type Plugin } from 'rolldown'

const ID = 'virtual:rne-sqlite-worker'
const RESOLVED_ID = `\0${ID}`
const WORKER = fileURLToPath(new URL('../src/main/sqlite/worker.ts', import.meta.url))

/**
 * Resolves `virtual:rne-sqlite-worker` to the code of the SQLite worker, bundled as a CommonJS
 * script, so the main process can start it with `new Worker(source, { eval: true })` without the
 * app shipping a separate worker file
 */
export function inlineWorker(): Plugin {
  return {
    name: 'rne-inline-worker',
    resolveId(id) {
      return id === ID ? RESOLVED_ID : null
    },
    async load(id) {
      if (id !== RESOLVED_ID) {
        return null
      }
      this.addWatchFile(WORKER)
      const { output } = await build({
        input: WORKER,
        platform: 'node',
        external: [/^node:/],
        write: false,
        output: { format: 'cjs' },
      })
      return `export default ${JSON.stringify(output[0].code)}`
    },
  }
}
