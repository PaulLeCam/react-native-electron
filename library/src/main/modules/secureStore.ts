import { safeStorage } from 'electron'

import { channel } from '../../shared/channels.js'
import type { DecryptedValue } from '../../types.js'
import type { ModuleContext } from '../attach.js'

async function isAvailable(): Promise<boolean> {
  if (!(await safeStorage.isAsyncEncryptionAvailable())) {
    return false
  }
  // Linux only: values would be stored with a hardcoded password
  return safeStorage.getSelectedStorageBackend?.() !== 'basic_text'
}

async function assertAvailable(): Promise<void> {
  if (!(await isAvailable())) {
    throw new Error('secure storage unavailable')
  }
}

async function encrypt(value: string): Promise<string> {
  return (await safeStorage.encryptStringAsync(value)).toString('base64')
}

export function register({ handle }: ModuleContext): void {
  handle(channel('secureStore', 'isAvailable'), () => isAvailable())
  handle(channel('secureStore', 'encrypt'), async (_event, value) => {
    if (typeof value !== 'string') {
      throw new Error('Invalid value')
    }
    await assertAvailable()
    return await encrypt(value)
  })
  handle(channel('secureStore', 'decrypt'), async (_event, encrypted): Promise<DecryptedValue> => {
    if (typeof encrypted !== 'string') {
      throw new Error('Invalid value')
    }
    await assertAvailable()
    const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(
      Buffer.from(encrypted, 'base64'),
    )
    // The key was rotated or a more secure one is available: the renderer stores the new value
    return shouldReEncrypt ? { value: result, encrypted: await encrypt(result) } : { value: result }
  })
}
