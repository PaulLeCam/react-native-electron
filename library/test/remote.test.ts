import { describe, expect, test } from 'vitest'

import { callRemote } from '../src/renderer/remote.js'

describe('callRemote()', () => {
  test('maps a missing handler to ERR_UNAVAILABLE', async () => {
    const error = new Error(
      "Error invoking remote method 'rne:clipboard:getText': Error: No handler registered for 'rne:clipboard:getText'",
    )
    const result = callRemote('clipboard', 'getString', () => Promise.reject(error))
    await expect(result).rejects.toMatchObject({ code: 'ERR_UNAVAILABLE' })
    await expect(result).rejects.toThrow('enable "clipboard" in attach()')
  })

  test('maps an unavailable error from main to ERR_UNAVAILABLE', async () => {
    const error = new Error(
      "Error invoking remote method 'rne:print:print': Error: ERR_UNAVAILABLE: PDF documents cannot be printed",
    )
    const result = callRemote('print', 'printAsync', () => Promise.reject(error))
    await expect(result).rejects.toMatchObject({ code: 'ERR_UNAVAILABLE' })
    await expect(result).rejects.toThrow(
      'print.printAsync is not available on Electron: PDF documents cannot be printed',
    )
  })

  test('passes other errors through', async () => {
    const error = new Error('react-native-electron: sender not allowed')
    await expect(callRemote('clipboard', 'getString', () => Promise.reject(error))).rejects.toBe(
      error,
    )
  })

  test('returns the call result', async () => {
    await expect(callRemote('clipboard', 'getString', () => Promise.resolve('ok'))).resolves.toBe(
      'ok',
    )
  })
})
