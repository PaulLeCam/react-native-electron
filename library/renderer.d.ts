import type { ReactNativeElectron } from './src/types.js'

declare global {
  interface Window {
    ReactNativeElectron: ReactNativeElectron
  }
}
