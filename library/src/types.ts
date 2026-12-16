export type AlertType = 'none' | 'info' | 'error' | 'question' | 'warning'

export type ShowAlertConfig = {
  message: string
  buttons?: Array<string>
  detail?: string
  type?: AlertType
  /** Index of the button returned when the dialog is dismissed with Escape */
  cancelId?: number
}

export type DecryptedValue = {
  value: string
  /** Set when the value was encrypted again with a new key, to replace the stored one */
  encrypted?: string
}

export type AppStateStatus = 'active' | 'background' | 'inactive'

export type ClipboardImage = {
  /** Data URL */
  data: string
  size: { width: number; height: number }
}

export type SyncReply<T> = { ok: true; value: T } | { ok: false; error: string }

export type ApplicationConstants = {
  applicationName: string
  nativeApplicationVersion: string
}

export type ThemeSource = 'light' | 'dark' | 'system'

export type PlatformSelection = {
  win32?: unknown
  linux?: unknown
  darwin?: unknown
  electron?: unknown
  web?: unknown
  default?: unknown
}

export type ReactNativeElectron = {
  platform: string
  alert: {
    show(config: ShowAlertConfig): Promise<number>
  }
  appearance: {
    setThemeSource(source: ThemeSource): Promise<void>
  }
  application: {
    getConstants(): SyncReply<ApplicationConstants> | undefined
  }
  keepAwake: {
    activate(tag: string): Promise<void>
    deactivate(tag: string): Promise<void>
  }
  secureStore: {
    isAvailable(): Promise<boolean>
    encrypt(value: string): Promise<string>
    decrypt(encrypted: string): Promise<DecryptedValue>
  }
  localization: {
    getSystemLanguages(): SyncReply<Array<string>> | undefined
  }
  appState: {
    getState(): Promise<AppStateStatus>
    addChangeListener(listener: (state: AppStateStatus) => void): () => void
  }
  clipboard: {
    getText(format: 'plainText' | 'html'): Promise<string>
    setText(text: string, format: 'plainText' | 'html'): Promise<void>
    hasText(): Promise<boolean>
    getImage(options: {
      format: 'png' | 'jpeg'
      jpegQuality?: number
    }): Promise<ClipboardImage | null>
    setImage(base64Image: string): Promise<void>
    hasImage(): Promise<boolean>
  }
  linking: {
    addURLListener(listener: (url: string) => void): () => void
    getInitialURL(): Promise<string | null>
    openURL(url: string): Promise<void>
  }
}
