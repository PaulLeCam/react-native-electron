import { EventEmitter } from 'node:events'
import type { App, WebContents } from 'electron'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import type { FakeWebContents } from './helpers/electron.js'

vi.mock('electron', () => ({ shell: { openExternal: vi.fn() } }))

const originalArgv = process.argv

async function setup() {
  vi.resetModules()
  const { createAttach } = await import('../src/main/attach.js')
  const linking = await import('../src/main/modules/linking.js')
  const { handleDeepLinks } = await import('../src/main/deepLinks.js')
  const { createFakeWebContents, createFrame } = await import('./helpers/electron.js')
  const { createRegistry } = await import('./helpers/registry.js')
  const attach = createAttach(createRegistry({ linking: linking.register }))
  const app = new EventEmitter()
  handleDeepLinks(app as unknown as App)
  const attachWindow = (): FakeWebContents => {
    const fake = createFakeWebContents()
    attach(fake as unknown as WebContents, { origins: ['file://'], modules: { linking: true } })
    return fake
  }
  const getInitialURL = (fake: FakeWebContents) =>
    fake.invoke('rne:linking:getInitialURL', createFrame('file:///app/index.html'))
  return { app, attachWindow, getInitialURL, handleDeepLinks }
}

function openURL(app: EventEmitter, url: string) {
  const event = { preventDefault: vi.fn() }
  app.emit('open-url', event, url)
  return event
}

describe('handleDeepLinks()', () => {
  beforeEach(() => {
    process.argv = ['/app']
  })
  afterEach(() => {
    process.argv = originalArgv
  })

  test('stores open-url before attach as the initial URL', async () => {
    const { app, attachWindow, getInitialURL } = await setup()
    openURL(app, 'myapp://a')
    const fake = attachWindow()
    await expect(getInitialURL(fake)).resolves.toBe('myapp://a')
    expect(fake.sent).toEqual([])
  })

  test('sends open-url once the renderer has read the initial URL', async () => {
    const { app, attachWindow, getInitialURL } = await setup()
    const fake = attachWindow()
    await getInitialURL(fake)
    openURL(app, 'myapp://b')
    expect(fake.sent).toEqual([['rne:linking:url', 'myapp://b']])
  })

  test('keeps open-url received before the renderer is ready as the initial URL', async () => {
    const { app, attachWindow, getInitialURL } = await setup()
    const fake = attachWindow()
    openURL(app, 'myapp://early')
    expect(fake.sent).toEqual([])
    await expect(getInitialURL(fake)).resolves.toBe('myapp://early')
  })

  test('returns the launch URL on every call', async () => {
    const { app, attachWindow, getInitialURL } = await setup()
    openURL(app, 'myapp://launch')
    const fake = attachWindow()
    await expect(getInitialURL(fake)).resolves.toBe('myapp://launch')
    fake.emit('did-navigate')
    await expect(getInitialURL(fake)).resolves.toBe('myapp://launch')
    await expect(getInitialURL(attachWindow())).resolves.toBe('myapp://launch')
  })

  test('returns a URL received while no page was ready once, then the launch URL', async () => {
    const { app, attachWindow, getInitialURL } = await setup()
    openURL(app, 'myapp://launch')
    const first = attachWindow()
    await getInitialURL(first)
    first.emit('destroyed')
    openURL(app, 'myapp://reopen')
    const second = attachWindow()
    await expect(getInitialURL(second)).resolves.toBe('myapp://reopen')
    await expect(getInitialURL(second)).resolves.toBe('myapp://launch')
  })

  test('keeps open-url for the next window when all windows are closed', async () => {
    const { app, attachWindow, getInitialURL } = await setup()
    const first = attachWindow()
    await getInitialURL(first)
    first.emit('destroyed')
    openURL(app, 'myapp://reopen')
    await expect(getInitialURL(attachWindow())).resolves.toBe('myapp://reopen')
  })

  test('waits for the renderer again after a navigation', async () => {
    const { app, attachWindow, getInitialURL } = await setup()
    const fake = attachWindow()
    await getInitialURL(fake)
    fake.emit('did-navigate')
    openURL(app, 'myapp://reload')
    expect(fake.sent).toEqual([])
    await expect(getInitialURL(fake)).resolves.toBe('myapp://reload')
  })

  test('prevents default on open-url', async () => {
    const { app } = await setup()
    const event = openURL(app, 'myapp://a')
    expect(event.preventDefault).toHaveBeenCalled()
  })

  test('sends the URL from second-instance argv', async () => {
    const { app, attachWindow, getInitialURL } = await setup()
    const fake = attachWindow()
    await getInitialURL(fake)
    app.emit('second-instance', {}, ['/app', '--flag', 'myapp://c'])
    expect(fake.sent).toEqual([['rne:linking:url', 'myapp://c']])
  })

  test('ignores second-instance argv without a URL', async () => {
    const { app, attachWindow, getInitialURL } = await setup()
    const fake = attachWindow()
    await getInitialURL(fake)
    app.emit('second-instance', {}, ['/app', '--flag'])
    expect(fake.sent).toEqual([])
  })

  test('falls back to argv for the initial URL', async () => {
    process.argv = ['/app', 'myapp://d']
    const { attachWindow, getInitialURL } = await setup()
    await expect(getInitialURL(attachWindow())).resolves.toBe('myapp://d')
  })

  test('returns the argv URL on every call', async () => {
    process.argv = ['/app', 'myapp://d']
    const { attachWindow, getInitialURL } = await setup()
    const fake = attachWindow()
    await expect(getInitialURL(fake)).resolves.toBe('myapp://d')
    await expect(getInitialURL(fake)).resolves.toBe('myapp://d')
  })

  test('throws when called twice', async () => {
    const { handleDeepLinks } = await setup()
    expect(() => handleDeepLinks(new EventEmitter() as unknown as App)).toThrow(
      'deep links already handled',
    )
  })
})
