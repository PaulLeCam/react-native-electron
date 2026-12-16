import type { WebContents } from 'electron'
import { describe, expect, test, vi } from 'vitest'

const nativeTheme = vi.hoisted(() => ({ themeSource: 'system' }))
vi.mock('electron', () => ({ nativeTheme }))

const { createAttach } = await import('../../src/main/attach.js')
const { register } = await import('../../src/main/modules/appearance.js')
const { createFakeWebContents, createFrame } = await import('../helpers/electron.js')
const { createRegistry } = await import('../helpers/registry.js')

function setup() {
  const attach = createAttach(createRegistry({ appearance: register }))
  const fake = createFakeWebContents()
  attach(fake as unknown as WebContents, { origins: ['file://'], modules: { appearance: true } })
  return (source: unknown) =>
    fake.invoke('rne:appearance:setThemeSource', createFrame('file:///app/index.html'), source)
}

describe('appearance module', () => {
  test('sets themeSource', async () => {
    const setThemeSource = setup()
    await setThemeSource('dark')
    expect(nativeTheme.themeSource).toBe('dark')
    await setThemeSource('system')
    expect(nativeTheme.themeSource).toBe('system')
  })

  test('rejects invalid sources', async () => {
    const setThemeSource = setup()
    await expect(setThemeSource('blue')).rejects.toThrow('Invalid theme source')
    expect(nativeTheme.themeSource).toBe('system')
  })
})
