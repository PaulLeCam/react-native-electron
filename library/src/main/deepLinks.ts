import type { App } from 'electron'

import { getURLFromArgv } from './argv.js'
import { receiveURL } from './modules/linking.js'

let handled = false

/**
 * Forward deep links to the `Linking` APIs of windows attached with the `linking` module:
 * macOS `open-url` events (a URL received before any window is attached becomes the initial URL)
 * and the URL in the arguments of `second-instance` events.
 * Must be called before the app `ready` event to receive the URL that launched the app on macOS.
 */
export function handleDeepLinks(app: Pick<App, 'on'>): void {
  if (handled) {
    throw new Error('react-native-electron: deep links already handled')
  }
  handled = true

  app.on('open-url', (event, url) => {
    event.preventDefault()
    receiveURL(url)
  })
  app.on('second-instance', (_event, argv) => {
    const url = getURLFromArgv(argv)
    if (url != null) {
      receiveURL(url)
    }
  })
}
