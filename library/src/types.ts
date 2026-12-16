export type AlertType = 'none' | 'info' | 'error' | 'question' | 'warning'

export type ShowAlertConfig = {
  message: string
  buttons?: Array<string>
  detail?: string
  type?: AlertType
}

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
  clipboard: {
    getText(): Promise<string>
    setText(text: string): Promise<void>
  }
  linking: {
    addURLListener(listener: (url: string) => void): () => void
    getInitialURL(): Promise<string | null>
    openURL(url: string): Promise<void>
  }
}
