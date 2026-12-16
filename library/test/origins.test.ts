import { describe, expect, test } from 'vitest'

import { isAllowedSender, isAllowedURL, normalizeOrigin } from '../src/main/origins.js'
import { createFrame } from './helpers/electron.js'

function event(frame: unknown) {
  return { senderFrame: frame } as Parameters<typeof isAllowedSender>[0]
}

describe('normalizeOrigin()', () => {
  test('keeps protocol, host and port', () => {
    expect(normalizeOrigin('http://localhost:5174')).toBe('http://localhost:5174')
  })

  test('normalizes trailing paths', () => {
    expect(normalizeOrigin('http://localhost:5174/index.html?x=1')).toBe('http://localhost:5174')
    expect(normalizeOrigin('http://localhost:5174/')).toBe('http://localhost:5174')
  })

  test('maps all file URLs to file://', () => {
    expect(normalizeOrigin('file:///Applications/App.app/index.html')).toBe('file://')
    expect(normalizeOrigin('file://')).toBe('file://')
  })

  test('supports custom schemes', () => {
    expect(normalizeOrigin('app://bundle/index.html')).toBe('app://bundle')
  })

  test('returns null for invalid URLs', () => {
    expect(normalizeOrigin('not a url')).toBeNull()
  })
})

describe('isAllowedURL()', () => {
  test('matches normalized origins', () => {
    expect(isAllowedURL('http://localhost:5174/page', ['http://localhost:5174/'])).toBe(true)
    expect(isAllowedURL('http://localhost:5173/', ['http://localhost:5174'])).toBe(false)
  })

  test('allows any URL with "*"', () => {
    expect(isAllowedURL('https://any.test/', '*')).toBe(true)
  })
})

describe('isAllowedSender()', () => {
  test('allows a top-level frame from an allowed origin', () => {
    expect(isAllowedSender(event(createFrame('file:///x/index.html')), ['file://'])).toBe(true)
  })

  test('rejects a frame from another origin', () => {
    expect(isAllowedSender(event(createFrame('https://evil.test/')), ['file://'])).toBe(false)
  })

  test('rejects subframes, even with "*"', () => {
    const parent = createFrame('file:///x/index.html')
    expect(isAllowedSender(event(createFrame('file:///x/frame.html', parent)), '*')).toBe(false)
  })

  test('rejects a missing sender frame', () => {
    expect(isAllowedSender(event(null), '*')).toBe(false)
  })
})
