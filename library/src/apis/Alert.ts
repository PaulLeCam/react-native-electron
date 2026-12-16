import { callRemote } from '../renderer/remote.js'
import type { AlertType } from '../types.js'

const remote = window.ReactNativeElectron

type AlertButton = {
  text: string
  onPress?: () => void
}

export const alert = (
  title: string,
  message?: string,
  buttons: AlertButton[] = [],
  type: AlertType = 'none',
): void => {
  void callRemote('alert', 'alert', () =>
    remote.alert.show({
      type,
      buttons: buttons.map((b) => b.text),
      message: title,
      detail: message,
    }),
  ).then((response) => {
    buttons[response]?.onPress?.()
  })
}
