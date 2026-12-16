import { afterEach, describe, expect, test, vi } from 'vitest'

const show = vi.fn((_config: Record<string, unknown>) => Promise.resolve(0))

async function load() {
  vi.resetModules()
  vi.stubGlobal('window', { ReactNativeElectron: { alert: { show } } })
  return await import('../src/apis/Alert.js')
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('Alert', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test('maps the cancel button style to the cancel button index', async () => {
    const Alert = await load()
    Alert.alert('Title', 'Message', [{ text: 'Open' }, { text: 'Dismiss', style: 'cancel' }])
    expect(show).toHaveBeenLastCalledWith(
      expect.objectContaining({ buttons: ['Open', 'Dismiss'], cancelId: 1 }),
    )
  })

  test('calls the pressed button handler', async () => {
    show.mockResolvedValueOnce(1)
    const onPress = vi.fn()
    const Alert = await load()
    Alert.alert('Title', undefined, [{ text: 'A' }, { text: 'B', style: 'destructive', onPress }])
    await flush()
    expect(onPress).toHaveBeenCalledOnce()
  })
})
