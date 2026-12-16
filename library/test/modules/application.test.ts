import type { WebContents } from 'electron'
import { describe, expect, test, vi } from 'vitest'

vi.mock('electron', () => ({ app: { getName: () => 'My App', getVersion: () => '1.2.3' } }))

const { createAttach } = await import('../../src/main/attach.js')
const { register } = await import('../../src/main/modules/application.js')
const { createFakeWebContents, createFrame } = await import('../helpers/electron.js')
const { createRegistry } = await import('../helpers/registry.js')

describe('application module', () => {
  test('returns name and version', () => {
    const fake = createFakeWebContents()
    createAttach(createRegistry({ application: register }))(fake as unknown as WebContents, {
      origins: ['file://'],
      modules: { application: true },
    })
    expect(
      fake.sendSync('rne:application:constants', createFrame('file:///app/index.html')),
    ).toEqual({
      ok: true,
      value: { applicationName: 'My App', nativeApplicationVersion: '1.2.3' },
    })
  })
})
