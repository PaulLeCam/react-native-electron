import { callRemote } from './renderer/remote.js'

const remote = window.ReactNativeElectron

export function getString(): Promise<string> {
  return callRemote('clipboard', 'getString', () => remote.clipboard.getText())
}

export function setString(value: string): Promise<void> {
  return callRemote('clipboard', 'setString', () => remote.clipboard.setText(value))
}
