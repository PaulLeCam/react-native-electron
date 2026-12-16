# React Native Electron

[Electron](https://www.electronjs.org) extensions to [React Native for Web](https://reactnativeweb.dev)

## Introduction

This project aims to provide extensions to [React Native for Web](https://reactnativeweb.dev) targeted to the [Electron](https://www.electronjs.org) environment to support additional modules exposed by React Native (`Alert`) or alternative implementations (`Linking`) using Electron APIs.

## Installation

```sh
npm install react-native-electron
```

`electron` (v45+), `react` (v19) and `react-native-web` (v0.22) are required peer dependencies, make sure to install them as well:

```sh
npm install electron react react-dom react-native-web
```

Like `react-native-web`, this package is ESM-only and must be consumed through a bundler, aliasing `react-native` to `react-native-electron` in the renderer process.

TypeScript types require `@types/react` v19 and `react-native` v0.88+ (can be a dev dependency), with `react-native-web/types` added to `compilerOptions.types` in `tsconfig.json`.

## Electron setup

In order for the APIs exposed by `react-native-electron` to be accessible in Electron's renderer process, the following setup must be applied:

- `BrowserWindow` instances must be created with a `preload` script importing `react-native-electron/preload`. As this module is ESM and Electron loads sandboxed preload scripts as CommonJS, the preload script should be bundled, for example using Electron Forge's Vite plugin with a `preload` build target.
- Each window using the APIs must be attached in the main process with `attach()`, enabling only the modules it needs, for the origins it is expected to load.

```js
// src/preload.js
import 'react-native-electron/preload'
```

```js
// src/main.js
import { attach } from 'react-native-electron/main'

const window = new BrowserWindow({
  webPreferences: {
    preload: path.join(__dirname, 'preload.cjs'),
  },
})

attach(window.webContents, {
  // Vite dev server URL in development, packaged files in production
  origins: [MAIN_WINDOW_VITE_DEV_SERVER_URL ?? 'file://'],
  modules: { alert: true, clipboard: true, linking: true },
})
```

### `attach(webContents, options)`

Registers the main process handlers of the enabled modules for the given `webContents` only. Calls from windows that are not attached, or to modules that are not enabled, fail with an error whose `code` is `'ERR_UNAVAILABLE'`, while `Linking` `url` event listeners never get called. A `webContents` can only be attached once.

- `modules`: the modules to enable, any of `alert`, `clipboard` and `linking`, set to `true`.
- `origins` (required): array of URLs whose origin may call the enabled modules, or `'*'` to allow any origin. Origins are compared as `protocol//host`, so `http://localhost:5173/index.html` matches `http://localhost:5173`, and any `file:` URL matches `file://`. Use the dev server URL provided by your tooling rather than a hard-coded port.

Calls are only accepted from the top-level frame of the window, and only while it shows a page from an allowed origin: if the window navigates to another origin, calls are rejected.

### `sendOpenURL(url)`

Sends the URL to the `Linking` `url` event listeners of the windows attached with the `linking` module, for example from the `second-instance` or `open-url` app events.

### `getURLFromArgv(argv)`

Returns the last URL in the given command line arguments, ignoring the executable, app path, file paths and Chromium switches, or `null` if there is none. Useful to get the URL from the `argv` of the `second-instance` app event.

```js
app.on('second-instance', (_event, argv) => {
  const url = getURLFromArgv(argv)
  if (url != null) {
    sendOpenURL(url)
  }
})
```

## Example

See the `example` directory for the source code and the [Electron Forge](https://www.electronforge.io) + [Vite](https://vite.dev) config.

To run the demo app, fork this repository and run the following commands in the root folder:

- `pnpm install`
- `pnpm run build`
- `pnpm start`

## React Native APIs

These APIs mostly match React Native APIs, possibly with additional exports or options specific to Electron. They are exported by the main `react-native-electron` module.

### Alert

[React Native's Alert](https://reactnative.dev/docs/alert.html) implementation using [Electron's dialog](https://www.electronjs.org/docs/api/dialog/)

```ts
Alert.alert(
  title: string,
  message?: string,
  buttons?: Array<{ text: string; onPress?: () => void }>,
  type?: 'none' | 'info' | 'error' | 'question' | 'warning',
): void
```

`buttons` defaults to `[]` and `type` to `'none'`.

### Linking

[React Native's Linking](https://reactnative.dev/docs/linking.html) implementation using Electron's [app](https://www.electronjs.org/docs/api/app/) and [shell](https://www.electronjs.org/docs/api/shell/) APIs.

`Linking.openURL(url: string): Promise<void>`

`Linking.addEventListener(type: 'url', handler: (event: { url: string }) => void): { remove(): void }`

`Linking.canOpenURL(url: string): Promise<boolean>`: always resolves to `true`

`Linking.getInitialURL(): Promise<string | null>`: resolves with the last URL in the process' command line arguments (see `getURLFromArgv()`), expecting the app to be opened by a command such as `myapp myapp://test`

### Platform

[React Native's Platform](https://reactnative.dev/docs/platform.html)

`Platform.isElectron: boolean`

`Platform.OS: 'web'`

`Platform.nativeOS: string`

```ts
Platform.select(selection: {
  win32?: unknown
  linux?: unknown
  darwin?: unknown
  electron?: unknown
  web?: unknown
  default?: unknown
}): unknown
```

Returns the value for the current OS (`win32`, `linux` or `darwin`) if present, otherwise `electron`, then `web`, then `default`.

## Additional APIs

These modules provide additional functionalities not part of the main React Native APIs.

### Clipboard

Theses APIs provide interactions with the system's clipboard using [Electron's `clipboard` module](https://www.electronjs.org/docs/latest/api/clipboard). They are exported by the `react-native-electron/clipboard` module.

`getString(): Promise<string>`

`setString(value: string): Promise<void>`

## License

MIT  
See [LICENSE](LICENSE) file.
