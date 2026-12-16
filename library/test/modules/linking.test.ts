import type { WebContents } from 'electron'
import { describe, expect, test, vi } from 'vitest'

vi.mock('electron', () => ({ shell: { openExternal: vi.fn() } }))

const { createAttach } = await import('../../src/main/attach.js')
const { register, sendOpenURL } = await import('../../src/main/modules/linking.js')
const { createFakeWebContents } = await import('../helpers/electron.js')

const { createRegistry } = await import('../helpers/registry.js')

const attach = createAttach(createRegistry({ linking: register }))

function asWebContents(fake: ReturnType<typeof createFakeWebContents>): WebContents {
  return fake as unknown as WebContents
}

describe('sendOpenURL()', () => {
  test('sends open URL only to windows attached with linking', () => {
    const withLinking = createFakeWebContents()
    const withoutLinking = createFakeWebContents()
    attach(asWebContents(withLinking), { origins: ['file://'], modules: { linking: true } })
    attach(asWebContents(withoutLinking), { origins: ['file://'], modules: { clipboard: true } })

    sendOpenURL('myapp://test')
    expect(withLinking.sent).toEqual([['rne:linking:url', 'myapp://test']])
    expect(withoutLinking.sent).toEqual([])
  })

  test('skips windows navigated to a non-allowed origin', () => {
    const fake = createFakeWebContents('https://example.com/')
    attach(asWebContents(fake), { origins: ['file://'], modules: { linking: true } })
    sendOpenURL('myapp://test')
    expect(fake.sent).toEqual([])
  })

  test('stops sending to destroyed windows', () => {
    const fake = createFakeWebContents()
    attach(asWebContents(fake), { origins: ['file://'], modules: { linking: true } })
    fake.emit('destroyed')
    sendOpenURL('myapp://test')
    expect(fake.sent).toEqual([])
  })
})
