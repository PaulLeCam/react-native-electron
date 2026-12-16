import { callRemote } from '../renderer/remote.js'
import type { AlertType } from '../types.js'

const remote = window.ReactNativeElectron

export type AlertButton = {
  text: string
  onPress?: () => void
  /** A `'cancel'` button is pressed when the dialog is dismissed with Escape */
  style?: 'default' | 'cancel' | 'destructive'
}

export const alert = (
  title: string,
  message?: string,
  buttons: AlertButton[] = [],
  type: AlertType = 'none',
): void => {
  const cancelIndex = buttons.findIndex((button) => button.style === 'cancel')
  void callRemote('alert', 'alert', () =>
    remote.alert.show({
      type,
      buttons: buttons.map((b) => b.text),
      cancelId: cancelIndex === -1 ? undefined : cancelIndex,
      message: title,
      detail: message,
    }),
  ).then((response) => {
    buttons[response]?.onPress?.()
  })
}
