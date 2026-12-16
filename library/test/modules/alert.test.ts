import type { WebContents } from 'electron'
import { describe, expect, test, vi } from 'vitest'

const electron = vi.hoisted(() => ({
  window: {},
  showMessageBox: vi.fn((_window: unknown, _options: Record<string, unknown>) =>
    Promise.resolve({ response: 1 }),
  ),
}))
vi.mock('electron', () => ({
  BrowserWindow: { fromWebContents: () => electron.window },
  dialog: { showMessageBox: electron.showMessageBox },
}))

const { createAttach } = await import('../../src/main/attach.js')
const { register } = await import('../../src/main/modules/alert.js')
const { createFakeWebContents, createFrame } = await import('../helpers/electron.js')
const { createRegistry } = await import('../helpers/registry.js')

const attach = createAttach(createRegistry({ alert: register }))

function show(config: unknown) {
  const fake = createFakeWebContents()
  attach(fake as unknown as WebContents, { origins: ['file://'], modules: { alert: true } })
  return fake.invoke('rne:alert:show', createFrame('file:///app/index.html'), config)
}

describe('alert module', () => {
  test('passes the cancel button index', async () => {
    await expect(show({ message: 'Title', buttons: ['OK', 'Cancel'], cancelId: 1 })).resolves.toBe(
      1,
    )
    expect(electron.showMessageBox).toHaveBeenLastCalledWith(
      electron.window,
      expect.objectContaining({ buttons: ['OK', 'Cancel'], cancelId: 1 }),
    )
  })

  test('ignores an invalid cancel button index', async () => {
    await show({ message: 'Title', buttons: ['OK'], cancelId: 'x' })
    expect(electron.showMessageBox.mock.lastCall?.[1].cancelId).toBeUndefined()
  })
})
