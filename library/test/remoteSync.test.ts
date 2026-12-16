import { describe, expect, test } from 'vitest'

import { callRemoteSync } from '../src/renderer/remoteSync.js'

describe('callRemoteSync()', () => {
  test('returns the value of an ok reply', () => {
    expect(callRemoteSync('application', 'getConstants', () => ({ ok: true, value: 1 }))).toBe(1)
  })

  test('maps undefined to ERR_UNAVAILABLE', () => {
    expect(() => callRemoteSync('application', 'getConstants', () => undefined)).toThrow(
      expect.objectContaining({ code: 'ERR_UNAVAILABLE' }),
    )
    expect(() => callRemoteSync('application', 'getConstants', () => undefined)).toThrow(
      'enable "application" in attach()',
    )
  })

  test('throws on not-allowed', () => {
    expect(() =>
      callRemoteSync('application', 'getConstants', () => ({
        ok: false,
        error: 'react-native-electron: sender not allowed',
      })),
    ).toThrow('sender not allowed')
  })
})
