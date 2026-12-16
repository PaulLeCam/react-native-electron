import { describe, expect, test } from 'vitest'

import { checkValidInput, mergeDeep, normalizeStorageIndex } from '../src/shared/kvStore.js'

describe('kv-store helpers', () => {
  test('merges like Expo', () => {
    expect(mergeDeep({ a: 1, b: { c: [1] } }, { b: { c: [2], d: 3 } })).toEqual({
      a: 1,
      b: { c: [1, 2], d: 3 },
    })
    expect(mergeDeep('text', { a: 1 })).toEqual({ a: 1 })
    expect(mergeDeep({ a: 1 }, 'text')).toEqual({ a: 1 })
  })

  test('checks inputs like Expo', () => {
    expect(() => checkValidInput(1)).toThrow(
      '[SQLiteStorage] Using number type for key is not supported. Use string instead. Key passed: 1',
    )
    expect(() => checkValidInput('k', 2)).toThrow(
      '[SQLiteStorage] Using number type for value is not supported. Use string instead. Key passed: k. Value passed: 2',
    )
    expect(() => checkValidInput('', 'v')).not.toThrow()
  })

  test('normalizes indexes like Expo', () => {
    expect(normalizeStorageIndex(1.7)).toBe(1)
    expect(normalizeStorageIndex(-0)).toBe(0)
    expect(normalizeStorageIndex(Number.NaN)).toBe(0)
    expect(normalizeStorageIndex(-1)).toBeNull()
  })
})
