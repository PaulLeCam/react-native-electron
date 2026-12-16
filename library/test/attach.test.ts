import type { WebContents } from 'electron'
import { describe, expect, test, vi } from 'vitest'

import { createAttach, type ModuleRegistry } from '../src/main/attach.js'
import { createFakeWebContents, createFrame } from './helpers/electron.js'
import { createRegistry as createBaseRegistry } from './helpers/registry.js'

function createRegistry(): ModuleRegistry {
  return createBaseRegistry({
    alert: vi.fn(({ handle }) => handle('rne:alert:show', () => 0)),
    clipboard: vi.fn(({ handle }) => handle('rne:clipboard:getText', () => 'text')),
  })
}

function asWebContents(fake: ReturnType<typeof createFakeWebContents>): WebContents {
  return fake as unknown as WebContents
}

describe('attach()', () => {
  test('registers handlers only for enabled modules', () => {
    const registry = createRegistry()
    const fake = createFakeWebContents()
    createAttach(registry)(asWebContents(fake), {
      origins: ['file://'],
      modules: { clipboard: true },
    })
    expect(registry.clipboard).toHaveBeenCalledOnce()
    expect(registry.alert).not.toHaveBeenCalled()
    expect([...fake.handlers.keys()]).toEqual(['rne:clipboard:getText'])
  })

  test('answers calls from an allowed origin', async () => {
    const fake = createFakeWebContents()
    createAttach(createRegistry())(asWebContents(fake), {
      origins: ['http://localhost:5174'],
      modules: { clipboard: true },
    })
    await expect(
      fake.invoke('rne:clipboard:getText', createFrame('http://localhost:5174/index.html')),
    ).resolves.toBe('text')
  })

  test('rejects calls after navigation to a non-allowed origin', async () => {
    const fake = createFakeWebContents()
    createAttach(createRegistry())(asWebContents(fake), {
      origins: ['http://localhost:5174'],
      modules: { clipboard: true },
    })
    await expect(
      fake.invoke('rne:clipboard:getText', createFrame('https://example.com/')),
    ).rejects.toThrow('sender not allowed')
  })

  test('throws when attaching the same webContents twice', () => {
    const attach = createAttach(createRegistry())
    const fake = asWebContents(createFakeWebContents())
    attach(fake, { origins: '*', modules: {} })
    expect(() => attach(fake, { origins: '*', modules: {} })).toThrow('already attached')
  })

  test('throws on empty or invalid origins', () => {
    const attach = createAttach(createRegistry())
    expect(() =>
      attach(asWebContents(createFakeWebContents()), { origins: [], modules: {} }),
    ).toThrow('non-empty')
    expect(() =>
      attach(asWebContents(createFakeWebContents()), { origins: ['nope'], modules: {} }),
    ).toThrow('invalid origin "nope"')
  })

  test('passes module options to the module', () => {
    const registry = createRegistry()
    createAttach(registry)(asWebContents(createFakeWebContents()), {
      origins: '*',
      modules: { clipboard: true, sqlite: { databases: ['app.db'] } },
    })
    expect(registry.sqlite).toHaveBeenCalledWith(expect.anything(), { databases: ['app.db'] })
    expect(registry.clipboard).toHaveBeenCalledWith(expect.anything(), true)
  })

  test('rejects invalid sqlite grants', () => {
    const attach = createAttach(createRegistry())
    for (const sqlite of [{ databases: [] }, { databases: ['../x'] }, true]) {
      expect(() =>
        attach(asWebContents(createFakeWebContents()), {
          origins: '*',
          // @ts-expect-error invalid on purpose
          modules: { sqlite: sqlite as unknown as { databases: Array<string> } | 1 },
        }),
      ).toThrow('react-native-electron: invalid "sqlite" databases')
    }
  })

  test('throws on unknown modules', () => {
    const attach = createAttach(createRegistry())
    expect(() =>
      attach(asWebContents(createFakeWebContents()), {
        origins: '*',
        modules: { camera: true } as unknown as { alert: true },
      }),
    ).toThrow('unknown module "camera"')
  })
})
