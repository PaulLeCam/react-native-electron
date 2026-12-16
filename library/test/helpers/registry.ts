import { vi } from 'vitest'

import type { ModuleRegistry } from '../../src/main/attach.js'

export function createRegistry(overrides: Partial<ModuleRegistry> = {}): ModuleRegistry {
  return {
    alert: vi.fn(),
    appearance: vi.fn(),
    application: vi.fn(),
    appState: vi.fn(),
    clipboard: vi.fn(),
    device: vi.fn(),
    keepAwake: vi.fn(),
    linking: vi.fn(),
    localization: vi.fn(),
    notifications: vi.fn(),
    print: vi.fn(),
    screenCapture: vi.fn(),
    secureStore: vi.fn(),
    sqlite: vi.fn(),
    ...overrides,
  }
}
