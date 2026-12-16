import { callRemote } from '../renderer/remote.js'

const remote = window.ReactNativeElectron

export type LinkingSubscription = { remove(): void }

const noopSubscription: LinkingSubscription = { remove() {} }

export const addEventListener = (
  type: string,
  handler: (event: { url: string }) => void,
): LinkingSubscription => {
  if (type === 'url' && typeof handler === 'function') {
    const unsubscribe = remote.linking.addURLListener((url) => {
      handler({ url })
    })
    return { remove: unsubscribe }
  }
  return noopSubscription
}

export const openURL = (url: string): Promise<void> => {
  return callRemote('linking', 'openURL', () => remote.linking.openURL(url))
}

// Apply same behavior as RNW
export const canOpenURL = (_url: string): Promise<boolean> => Promise.resolve(true)

export const getInitialURL = async (): Promise<string | null> => {
  return (
    (await callRemote('linking', 'getInitialURL', () => remote.linking.getInitialURL())) || null
  )
}
