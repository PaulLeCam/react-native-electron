import type { WebContents } from 'electron'
import { beforeEach, describe, expect, test, vi } from 'vitest'

const powerSaveBlocker = vi.hoisted(() => {
  let nextId = 1
  return {
    start: vi.fn(() => nextId++),
    stop: vi.fn(),
    reset() {
      nextId = 1
      this.start.mockClear()
      this.stop.mockClear()
    },
  }
})
vi.mock('electron', () => ({ powerSaveBlocker }))

const { createAttach } = await import('../../src/main/attach.js')
const { register } = await import('../../src/main/modules/keepAwake.js')
const { createFakeWebContents, createFrame } = await import('../helpers/electron.js')
const { createRegistry } = await import('../helpers/registry.js')

const attach = createAttach(createRegistry({ keepAwake: register }))
const frame = createFrame('file:///app/index.html')

function setup() {
  const fake = createFakeWebContents()
  attach(fake as unknown as WebContents, { origins: ['file://'], modules: { keepAwake: true } })
  return {
    fake,
    activate: (tag: string) => fake.invoke('rne:keepAwake:activate', frame, tag),
    deactivate: (tag: string) => fake.invoke('rne:keepAwake:deactivate', frame, tag),
  }
}

describe('keepAwake module', () => {
  beforeEach(() => {
    powerSaveBlocker.reset()
  })

  test('activating the same tag twice starts one blocker', async () => {
    const { activate } = setup()
    await activate('a')
    await activate('a')
    expect(powerSaveBlocker.start).toHaveBeenCalledTimes(1)
    expect(powerSaveBlocker.start).toHaveBeenCalledWith('prevent-display-sleep')
  })

  test('deactivate stops the blocker', async () => {
    const { activate, deactivate } = setup()
    await activate('a')
    await deactivate('a')
    expect(powerSaveBlocker.stop).toHaveBeenCalledWith(1)
    await deactivate('a')
    expect(powerSaveBlocker.stop).toHaveBeenCalledTimes(1)
  })

  test('releases blockers when the window is destroyed', async () => {
    const { activate, fake } = setup()
    await activate('a')
    await activate('b')
    fake.emit('destroyed')
    expect(powerSaveBlocker.stop.mock.calls).toEqual([[1], [2]])
  })

  test('does not release blockers when a navigation only starts', async () => {
    const { activate, fake } = setup()
    await activate('a')
    // Navigations prevented in will-navigate, downloads and external protocols never commit
    fake.emit('did-start-navigation', { isMainFrame: true, isSameDocument: false })
    expect(powerSaveBlocker.stop).not.toHaveBeenCalled()
  })

  test('releases blockers when the page navigates or reloads', async () => {
    const { activate, fake } = setup()
    await activate('a')
    fake.emit('did-navigate')
    expect(powerSaveBlocker.stop).toHaveBeenCalledWith(1)
  })

  test('releases blockers when the renderer process is gone', async () => {
    const { activate, fake } = setup()
    await activate('a')
    fake.emit('render-process-gone')
    expect(powerSaveBlocker.stop).toHaveBeenCalledWith(1)
  })

  test('keeps tags separate between windows', async () => {
    const first = setup()
    const second = setup()
    await first.activate('a')
    await second.activate('a')
    expect(powerSaveBlocker.start).toHaveBeenCalledTimes(2)
    first.fake.emit('destroyed')
    expect(powerSaveBlocker.stop.mock.calls).toEqual([[1]])
  })
})
