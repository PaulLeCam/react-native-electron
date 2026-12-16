import { describe, expect, test } from 'vitest'

import { isValidDatabaseName } from '../../src/main/sqlite/names.js'

describe('isValidDatabaseName()', () => {
  test('accepts file names and :memory:', () => {
    for (const name of ['app.db', 'ExpoSQLiteStorage', ':memory:']) {
      expect(isValidDatabaseName(name)).toBe(true)
    }
    for (const name of ['', '.', '..', '../x', 'a/b', 'a\\b', 'x\0', 42]) {
      expect(isValidDatabaseName(name)).toBe(false)
    }
  })
})
