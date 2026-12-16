import { EventEmitter } from 'node:events'
import type { WebContents } from 'electron'
import { describe, expect, test, vi } from 'vitest'

import { createAttach } from '../src/main/attach.js'
import { createFakeWebContents, createFrame } from './helpers/electron.js'
import { createRegistry } from './helpers/registry.js'

function setup(url?: string) {
  const fake = createFakeWebContents(url)
  const attach = createAttach(
    createRegistry({
      application: vi.fn(({ onSync }) => {
        onSync('rne:application:constants', () => ({ applicationName: 'App' }))
        onSync('rne:application:fail', () => {
          throw new Error('boom')
        })
      }),
    }),
    { syncChannels: ['rne:application:constants', 'rne:application:fail'] },
  )
  attach(fake as unknown as WebContents, { origins: ['file://'], modules: { application: true } })
  return fake
}

describe('synchronous channel fallback', () => {
  function setupFallback() {
    const ipcMain = new EventEmitter()
    const attach = createAttach(
      createRegistry({
        application: vi.fn(({ onSync }) => {
          onSync('rne:application:constants', () => 'value')
        }),
      }),
      { ipcMain: ipcMain as never, syncChannels: ['rne:application:constants'] },
    )
    const emit = (sender: unknown) => {
      const event: { sender: unknown; returnValue?: unknown } = { sender }
      ipcMain.emit('rne:application:constants', event)
      return event
    }
    return { attach, emit, ipcMain }
  }

  test('replies null to windows without the module', () => {
    const { attach, emit } = setupFallback()
    const fake = createFakeWebContents()
    attach(fake as unknown as WebContents, { origins: '*', modules: { clipboard: true } })
    const event = emit(fake)
    expect('returnValue' in event).toBe(true)
    expect(event.returnValue).toBeNull()
  })

  test('does not reply to windows with the module', () => {
    const { attach, emit } = setupFallback()
    const fake = createFakeWebContents()
    attach(fake as unknown as WebContents, { origins: '*', modules: { application: true } })
    expect('returnValue' in emit(fake)).toBe(false)
  })

  test('installs the fallback once, on the first attach', () => {
    const { attach, ipcMain } = setupFallback()
    expect(ipcMain.listenerCount('rne:application:constants')).toBe(0)
    attach(createFakeWebContents() as unknown as WebContents, { origins: '*', modules: {} })
    attach(createFakeWebContents() as unknown as WebContents, { origins: '*', modules: {} })
    expect(ipcMain.listenerCount('rne:application:constants')).toBe(1)
  })
})

describe('ModuleContext.onSync()', () => {
  test('returns an ok reply', () => {
    const fake = setup()
    expect(
      fake.sendSync('rne:application:constants', createFrame('file:///app/index.html')),
    ).toEqual({
      ok: true,
      value: { applicationName: 'App' },
    })
  })

  test('returns an error reply for a non-allowed sender', () => {
    const fake = setup()
    expect(fake.sendSync('rne:application:constants', createFrame('https://example.com/'))).toEqual(
      {
        ok: false,
        error: 'react-native-electron: sender not allowed',
      },
    )
  })

  test('returns an error reply when the listener throws', () => {
    const fake = setup()
    expect(fake.sendSync('rne:application:fail', createFrame('file:///app/index.html'))).toEqual({
      ok: false,
      error: 'boom',
    })
  })

  test('throws for a channel without fallback', () => {
    const attach = createAttach(
      createRegistry({
        application: vi.fn(({ onSync }) => {
          onSync('rne:application:unknown', () => 'value')
        }),
      }),
      { syncChannels: ['rne:application:constants'] },
    )
    expect(() => {
      attach(createFakeWebContents() as unknown as WebContents, {
        origins: ['file://'],
        modules: { application: true },
      })
    }).toThrow('not a synchronous channel')
  })
})
