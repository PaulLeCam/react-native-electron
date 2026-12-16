import type { Listener } from '../types.js'

const remote = window.ReactNativeElectron

export type LinkingSubscription = { remove(): void }

const noopSubscription: LinkingSubscription = { remove() {} }

export const addEventListener = (
  type: string,
  handler: (event: { url: string }) => void,
): LinkingSubscription => {
  if (type === 'url' && typeof handler === 'function') {
    const wrapHandler: Listener = (_event, url) => {
      handler({ url: url as string })
    }
    remote.appOpenURL.addListener(wrapHandler)
    return {
      remove() {
        remote.appOpenURL.removeListener(wrapHandler)
      },
    }
  }
  return noopSubscription
}

export const openURL = async (url: string): Promise<void> => {
  await remote.openURL(url)
}

// Apply same behavior as RNW
export const canOpenURL = (): Promise<boolean> => Promise.resolve(true)

export const getInitialURL = async (): Promise<string | null> => {
  return (await remote.getInitialURL()) || null
}
