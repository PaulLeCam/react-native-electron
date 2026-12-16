import { describe, expect, test } from 'vitest'

import { getURLFromArgv } from '../src/main/argv.js'

describe('getURLFromArgv()', () => {
  test('skips Chromium switches in packaged apps', () => {
    expect(
      getURLFromArgv([
        '/Applications/App.app/Contents/MacOS/App',
        '--allow-file-access-from-files',
        'myapp://open/1',
      ]),
    ).toBe('myapp://open/1')
  })

  test('skips the app path when running with the electron binary', () => {
    expect(getURLFromArgv(['/path/to/electron', '.', 'https://electronjs.org/docs/'])).toBe(
      'https://electronjs.org/docs/',
    )
    expect(getURLFromArgv(['/path/to/electron', '.'])).toBeNull()
  })

  test('ignores file paths, including Windows drive paths', () => {
    expect(getURLFromArgv(['C:\\App\\app.exe', 'C:\\Users\\me\\file.txt'])).toBeNull()
    expect(getURLFromArgv(['/usr/bin/app', '/home/me/file.txt'])).toBeNull()
  })

  test('returns the last URL', () => {
    expect(getURLFromArgv(['app', 'myapp://a', 'myapp://b'])).toBe('myapp://b')
  })
})
