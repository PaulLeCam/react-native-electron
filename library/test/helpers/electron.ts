import { EventEmitter } from 'node:events'

type Listener = (event: unknown, ...args: Array<unknown>) => unknown

export type FakeFrame = { url: string; parent: FakeFrame | null }

export function createFrame(url: string, parent: FakeFrame | null = null): FakeFrame {
  return { url, parent }
}

export function createFakeWebContents(url = 'file:///app/index.html') {
  const emitter = new EventEmitter()
  const handlers = new Map<string, Listener>()
  const sent: Array<[string, ...Array<unknown>]> = []
  const webContents = Object.assign(emitter, {
    handlers,
    sent,
    mainFrame: createFrame(url),
    ipc: {
      handle(channel: string, listener: Listener) {
        if (handlers.has(channel)) {
          throw new Error(`Attempted to register a second handler for '${channel}'`)
        }
        handlers.set(channel, listener)
      },
    },
    send(channel: string, ...args: Array<unknown>) {
      sent.push([channel, ...args])
    },
    invoke(channel: string, frame: FakeFrame | null, ...args: Array<unknown>) {
      const handler = handlers.get(channel)
      if (handler == null) {
        return Promise.reject(new Error(`No handler registered for '${channel}'`))
      }
      return Promise.resolve().then(() =>
        handler({ sender: webContents, senderFrame: frame }, ...args),
      )
    },
  })
  return webContents
}

export type FakeWebContents = ReturnType<typeof createFakeWebContents>
