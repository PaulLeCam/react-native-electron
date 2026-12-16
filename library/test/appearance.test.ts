import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

const webAppearance = vi.hoisted(() => ({
  getColorScheme: vi.fn(() => 'light'),
  setColorScheme: vi.fn(),
  addChangeListener: vi.fn(),
}))
vi.mock('react-native-web', () => ({ Appearance: webAppearance }))

const setThemeSource = vi.fn<(source: string) => Promise<void>>()

async function load() {
  vi.resetModules()
  vi.stubGlobal('window', { ReactNativeElectron: { appearance: { setThemeSource } } })
  const { Appearance } = await import('../src/apis/Appearance.js')
  return Appearance
}

describe('Appearance', () => {
  beforeEach(() => {
    setThemeSource.mockReset().mockResolvedValue(undefined)
    webAppearance.setColorScheme.mockReset()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test('applies the RNW scheme and sets the native theme source', async () => {
    const Appearance = await load()
    Appearance.setColorScheme('dark')
    expect(webAppearance.setColorScheme).toHaveBeenCalledWith('dark')
    expect(setThemeSource).toHaveBeenCalledWith('dark')
  })

  test('maps unspecified to system', async () => {
    const Appearance = await load()
    Appearance.setColorScheme('unspecified')
    expect(setThemeSource).toHaveBeenCalledWith('system')
  })

  test('maps null to system', async () => {
    const Appearance = await load()
    // Not allowed by the types, but supported at runtime like React Native
    Appearance.setColorScheme(null as never)
    expect(setThemeSource).toHaveBeenCalledWith('system')
  })

  test('still applies the RNW scheme when not attached', async () => {
    setThemeSource.mockRejectedValue(
      new Error(
        "Error invoking remote method 'rne:appearance:setThemeSource': Error: No handler registered",
      ),
    )
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const Appearance = await load()
    Appearance.setColorScheme('dark')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(webAppearance.setColorScheme).toHaveBeenCalledWith('dark')
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  test('warns on other errors', async () => {
    setThemeSource.mockRejectedValue(new Error('react-native-electron: sender not allowed'))
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const Appearance = await load()
    Appearance.setColorScheme('dark')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })

  test('delegates getColorScheme and addChangeListener to RNW', async () => {
    const Appearance = await load()
    expect(Appearance.getColorScheme()).toBe('light')
    const listener = () => {}
    Appearance.addChangeListener(listener)
    expect(webAppearance.addChangeListener).toHaveBeenCalledWith(listener)
  })
})
