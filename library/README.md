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
  modules: { alert: true, appearance: true, appState: true, clipboard: true, linking: true },
})
```

### `attach(webContents, options)`

Registers the main process handlers of the enabled modules for the given `webContents` only. Calls from windows that are not attached, or to modules that are not enabled, mostly fail with an error whose `code` is `'ERR_UNAVAILABLE'`, while `Linking` `url` event listeners never get called; some modules fall back to other values instead, as described in their section. A `webContents` can only be attached once. The `application` and `localization` modules read values synchronously: call `attach()` before loading a page that imports them.

- `modules`: the modules to enable, set to `true`: `alert`, `appearance`, `appState` and `linking` for the React Native APIs, and the [additional APIs](#additional-apis) modules. The `sqlite` module is enabled with the databases the window may open instead, such as `sqlite: { databases: ['app.db'] }`.
- `origins` (required): array of URLs whose origin may call the enabled modules, or `'*'` to allow any origin. Origins are compared as `protocol//host`, so `http://localhost:5173/index.html` matches `http://localhost:5173`, and any `file:` URL matches `file://`. Use the dev server URL provided by your tooling rather than a hard-coded port.

Calls are only accepted from the top-level frame of the window, and only while it shows a page from an allowed origin: if the window navigates to another origin, calls are rejected.

### `sendOpenURL(url)`

Sends the URL to the `Linking` `url` event listeners of the windows attached with the `linking` module, for example from the `second-instance` or `open-url` app events.

### `handleDeepLinks(app)`

Forwards deep links to the `Linking` APIs of the windows attached with the `linking` module. Call it in the main process before the app `ready` event, after acquiring the single instance lock if the app uses one:

- macOS `open-url` events and `second-instance` events (the URL in the arguments of the second instance, see `getURLFromArgv()`) are sent to the `Linking` `url` event listeners of the attached windows whose page has called `Linking.getInitialURL()`.
- If there is no such window, the URL is returned by `Linking.getInitialURL()` instead, so call it when the app starts: while the first window is loading, the URL becomes the launch URL; later, for example after all windows are closed on macOS, it is returned once by the next call.

```js
import { app } from 'electron'
import { handleDeepLinks } from 'react-native-electron/main'

if (app.requestSingleInstanceLock()) {
  handleDeepLinks(app)
} else {
  app.quit()
}
```

The app still needs to register its URL scheme, for example with `app.setAsDefaultProtocolClient()` or the `protocols` option of its packager.

### `getURLFromArgv(argv)`

Returns the last URL in the given command line arguments, ignoring the executable, app path, file paths and Chromium switches, or `null` if there is none. `handleDeepLinks()` uses it for `second-instance` events.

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
  buttons?: Array<{ text: string; onPress?: () => void; style?: 'default' | 'cancel' | 'destructive' }>,
  type?: 'none' | 'info' | 'error' | 'question' | 'warning',
): void
```

`buttons` defaults to `[]` and `type` to `'none'`. The first button is the default one, pressed with Return. The button with the `'cancel'` style is pressed when the dialog is dismissed with Escape, `'destructive'` has no specific styling.

### Appearance

[React Native's Appearance](https://reactnative.dev/docs/appearance) implementation from React Native for Web, with `setColorScheme()` also setting [Electron's `nativeTheme.themeSource`](https://www.electronjs.org/docs/latest/api/native-theme) when the window is attached with the `appearance` module, so native menus, dialogs and title bars follow the color scheme.

`Appearance.setColorScheme(scheme: 'light' | 'dark' | 'unspecified'): void`: `'unspecified'` (or `null`) follows the system color scheme again.

`nativeTheme` is shared by the whole app: setting the color scheme in one window applies to the native UI of all windows, and to the `prefers-color-scheme` media query in all of them.

### AppState

[React Native's AppState](https://reactnative.dev/docs/appstate) and `useAppState()`. When the window is attached with the `appState` module, the state follows the Electron window:

- `active`: the window is focused.
- `inactive`: the window is visible but not focused, for example when another app is in the foreground.
- `background`: the window is minimized or hidden.

Otherwise React Native for Web's behavior applies: `active` when the page is visible, `background` when it is hidden. Apps that treat any state other than `active` as backgrounded should only enable the module if they expect `inactive`. Window events that happen together, such as losing focus then being minimized, result in a single `change` event (delayed by 50ms).

The `blur` and `focus` events are emitted when the window loses or gains focus, whether or not the module is enabled.

### Linking

[React Native's Linking](https://reactnative.dev/docs/linking.html) implementation using Electron's [app](https://www.electronjs.org/docs/api/app/) and [shell](https://www.electronjs.org/docs/api/shell/) APIs.

`Linking.openURL(url: string): Promise<void>`

`Linking.addEventListener(type: 'url', handler: (event: { url: string }) => void): { remove(): void }`

`Linking.canOpenURL(url: string): Promise<boolean>`: always resolves to `true`

`Linking.getInitialURL(): Promise<string | null>`: resolves with the URL that launched the app, like React Native: the URL received by `handleDeepLinks()` before the first page was ready (the last one if several were received), otherwise the last URL in the process' command line arguments (see `getURLFromArgv()`), expecting the app to be opened by a command such as `myapp myapp://test`. The launch URL is returned by every call, including after a reload or in other windows. A URL received by `handleDeepLinks()` later while no page was ready is returned once instead.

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

These modules provide additional functionalities not part of the main React Native APIs. Each module exports every name of the package it implements, so aliasing the package is a drop-in replacement: unsupported functions throw or reject with an error whose `code` is `'ERR_UNAVAILABLE'`. Most of them implement a subset of a community package's API, so the package can be aliased to the module in the renderer bundler config, like `react-native` is aliased to `react-native-electron`. Functions of the package that Electron cannot support are exported, but throw or reject with an error whose `code` is `'ERR_UNAVAILABLE'`.

Each module must be enabled for the window in `attach()`, using the module name in the heading below.

For example with Vite, to import the modules using the Expo package names:

```ts
// vite.renderer.config.mts
export default defineConfig({
  resolve: {
    alias: [
      { find: /^react-native$/, replacement: 'react-native-electron' },
      { find: /^expo-application$/, replacement: 'react-native-electron/application' },
      { find: /^expo-clipboard$/, replacement: 'react-native-electron/clipboard' },
      { find: /^expo-device$/, replacement: 'react-native-electron/device' },
      { find: /^expo-keep-awake$/, replacement: 'react-native-electron/keep-awake' },
      { find: /^expo-localization$/, replacement: 'react-native-electron/localization' },
      { find: /^expo-notifications$/, replacement: 'react-native-electron/notifications' },
      { find: /^expo-print$/, replacement: 'react-native-electron/print' },
      { find: /^expo-screen-capture$/, replacement: 'react-native-electron/screen-capture' },
      { find: /^expo-secure-store$/, replacement: 'react-native-electron/secure-store' },
      { find: /^expo-sqlite\/kv-store$/, replacement: 'react-native-electron/sqlite-kv-store' },
      { find: /^expo-sqlite$/, replacement: 'react-native-electron/sqlite' },
    ],
  },
})
```

With TypeScript, map the same names to the module types in `compilerOptions.paths`, for example `"expo-clipboard": ["./node_modules/react-native-electron/dist/clipboard.d.ts"]`. The example app uses both.

### Application (`application`)

Implements [`expo-application`](https://docs.expo.dev/versions/latest/sdk/application/) (tracked version: 58.1), exported by the `react-native-electron/application` module.

- `applicationName: string | null`: `app.getName()`
- `nativeApplicationVersion: string | null`: `app.getVersion()`
- `applicationId: null`, `nativeBuildVersion: null`: Electron has no equivalent
- `ApplicationReleaseType` is exported with Expo's values.

Both constants are `null` if the window is not attached with the `application` module. All the functions (`getInstallationTimeAsync()`, `getLastUpdateTimeAsync()` and the Android and iOS specific ones) are unavailable.

### Device (`device`)

Implements [`expo-device`](https://docs.expo.dev/versions/latest/sdk/device/) (tracked version: 58.0), exported by the `react-native-electron/device` module.

- `osName`: `'Mac OS'`, `'Windows'` or `'Linux'`, the names used by Expo on web.
- `osVersion`: the OS version from `process.getSystemVersion()`, such as `15.2` on macOS (not the kernel version).
- `osBuildId`: Node's `os.version()`. `deviceName`: the host name. `totalMemory`: `os.totalmem()` in bytes. `supportedCpuArchitectures`: `[os.arch()]`.
- `brand` and `manufacturer`: `'Apple'` on macOS, otherwise `null`.
- `deviceType`: `DeviceType.DESKTOP`, `isDevice`: `true`.
- `modelId`, `modelName`, `designName`, `productName`, `deviceYearClass`, `osInternalBuildId`, `osBuildFingerprint`, `platformApiLevel`: `null`, Electron has no equivalent.
- `getDeviceTypeAsync()` resolves with `DeviceType.DESKTOP`, `getUptimeAsync()` with the milliseconds since the system booted, `getMaxMemoryAsync()` with `Number.MAX_SAFE_INTEGER` (as Expo on iOS), `isRootedExperimentalAsync()` and `isSideLoadingEnabledAsync()` with `false`, `getPlatformFeaturesAsync()` with `[]` and `hasPlatformFeatureAsync()` with `false`.

If the window is not attached with the `device` module, constants other than `isDevice` are `null` and the functions reject with `ERR_UNAVAILABLE`.

### Keep awake (`keepAwake`)

Implements [`expo-keep-awake`](https://docs.expo.dev/versions/latest/sdk/keep-awake/) (tracked version: 58.0) with [Electron's `powerSaveBlocker`](https://www.electronjs.org/docs/latest/api/power-save-blocker) (`prevent-display-sleep`), exported by the `react-native-electron/keep-awake` module.

- `activateKeepAwakeAsync(tag?: string): Promise<void>` and `deactivateKeepAwake(tag?: string): Promise<void>`, with `ExpoKeepAwakeTag` as default tag (`activateKeepAwake()` is the deprecated alias).
- `useKeepAwake(tag?: string, options?: KeepAwakeOptions): void`: keeps the display awake while the component is mounted.
- `isAvailableAsync(): Promise<boolean>`: resolves to `true` if the window is attached with the `keepAwake` module.
- `addListener()` is unavailable.
- `KeepAwakeEventState` is exported with Expo's values.

Blockers are released when their window reloads, navigates to another page or is closed.

### Localization (`localization`)

Implements [`expo-localization`](https://docs.expo.dev/versions/latest/sdk/localization/) (tracked version: 58.0), exported by the `react-native-electron/localization` module.

- `getLocales()`: one locale per language of `app.getPreferredSystemLanguages()`, the preferred one first. Locale fields are derived with the `Intl` APIs: `languageTag`, `languageCode`, `languageScriptCode`, `regionCode`, `languageRegionCode`, `textDirection`, `decimalSeparator`, `digitGroupingSeparator`, `measurementSystem` (`'us'` or `'metric'`) and `temperatureUnit` are set, the currency fields are `null`. `measurementSystem` and `temperatureUnit` are `null` for languages without a region.
- `getCalendars()`: a single calendar for the preferred language, with `calendar`, `timeZone`, `uses24hourClock` and `firstWeekday` (1 is Sunday).
- `useLocales()` and `useCalendars()`: same values, they do not update when the system settings change.
- `CalendarIdentifier` and `Weekday` are exported with Expo's values.

If the window is not attached with the `localization` module, the locales are derived from `navigator.languages`.

### Notifications (`notifications`)

Implements a subset of [`expo-notifications`](https://docs.expo.dev/versions/latest/sdk/notifications/) (tracked version: 58.1) with [Electron's `Notification`](https://www.electronjs.org/docs/latest/api/notification), exported by the `react-native-electron/notifications` module. Notifications are shown and scheduled by the main process.

- `scheduleNotificationAsync(request: NotificationRequestInput): Promise<string>`: resolves with the notification identifier. Supported triggers are `null` (now), `{ type: SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, repeats? }` (`seconds` must be more than 0, and at least 60 when repeating, as in Expo) and `{ type: SchedulableTriggerInputTypes.DATE, date }` (a past date shows the notification now). Other triggers reject with `ERR_UNAVAILABLE`. The content's `title`, `subtitle`, `body` and `data` are supported, `sound: false` shows the notification silently, other fields are ignored.
- `getAllScheduledNotificationsAsync()`, `cancelScheduledNotificationAsync(identifier)`, `cancelAllScheduledNotificationsAsync()` and `getNextTriggerDateAsync(trigger)`.
- `getPresentedNotificationsAsync()`, `dismissNotificationAsync(identifier)` and `dismissAllNotificationsAsync()`: notifications are presented until they are closed or clicked, up to the 100 most recent per window (the system does not always report notifications dismissed from its notification center).
- `addNotificationReceivedListener()`, `addNotificationResponseReceivedListener()`, `addNotificationResponseClearedListener()`, `getLastNotificationResponse()`, `getLastNotificationResponseAsync()`, `clearLastNotificationResponse()`, `clearLastNotificationResponseAsync()` and `useLastNotificationResponse()`. Clicking a notification restores and focuses its window, then sends the response with `DEFAULT_ACTION_IDENTIFIER`. The last response is kept by the main process, so a page reloaded after the click still gets it.
- `setNotificationHandler(handler)`: follows Expo's foreground rule, the foreground being the window that scheduled the notification being focused. When it is focused, the notification is shown only if the handler returns `shouldShowBanner` or `shouldShowList` (or the deprecated `shouldShowAlert`), and not shown without a handler. When it is not focused, the notification is always shown. Received listeners are called either way. The main process waits 3 seconds for the handler, then calls `handleError` with a `NotificationTimeoutError` and does not show the notification.
- `getPermissionsAsync()` and `requestPermissionsAsync()`: granted if the system supports notifications, otherwise denied, `canAskAgain` is `false`. There is no permission prompt on desktop, the system settings decide.
- `getBadgeCountAsync()` and `setBadgeCountAsync(count)`: [`app.setBadgeCount()`](https://www.electronjs.org/docs/latest/api/app#appsetbadgecountcount-linux-macos) on macOS and Linux (Unity), `setBadgeCountAsync()` resolves `false` on Windows.
- Push tokens, topics, background tasks and categories reject with `ERR_UNAVAILABLE`. Android channels and exact alarm permissions return Expo's values on other platforms (`[]`, `null` or granted). `addPushTokenListener()` and `addNotificationsDroppedListener()` never call their listener.

A notification belongs to the window that scheduled it: its events are only sent to this window, the functions listing, cancelling and dismissing all notifications only act on this window's notifications, and its scheduled notifications are cancelled when the window is closed. An identifier used by another window rejects.

On macOS, notifications are only shown by signed apps whose code signature matches the bundle identifier: unsigned and ad-hoc signed builds do not show them. An Apple Development identity is enough for local testing.

### Print (`print`)

Implements [`expo-print`](https://docs.expo.dev/versions/latest/sdk/print/) (tracked version: 58.0) with [`webContents.print()`](https://www.electronjs.org/docs/latest/api/web-contents#contentsprintoptions-callback) and [`webContents.printToPDF()`](https://www.electronjs.org/docs/latest/api/web-contents#contentsprinttopdfoptions), exported by the `react-native-electron/print` module.

- `printAsync(options: PrintOptions): Promise<void>`: opens the system print dialog and resolves when it closes, also when the user cancels. Calls from the same window wait for the previous dialog to close. Without `html` or `uri`, prints the current window, like Expo on web. With `html` or `uri`, prints the document from a hidden window.
- `printToFileAsync(options?: FilePrintOptions): Promise<FilePrintResult>`: writes a PDF to the app's temp directory (`app.getPath('temp')`) and resolves with `{ uri, numberOfPages, base64? }`. Without `html`, prints the current window. Deleting the file is up to the app.
- `width` and `height` (points, US Letter 612×792 by default), `margins` (points) and `orientation` (`Orientation.portrait` or `Orientation.landscape`, `printAsync()` only) are supported. `printerUrl`, `useMarkupFormatter`, `markupFormatterIOS` and `textZoom` are ignored.
- `selectPrinterAsync()` is unavailable.

Documents are rendered with JavaScript disabled, without access to local files, and navigation and new windows are denied: content built by scripts prints blank, local images must be inlined as data URLs, and `uri` must be an `http:` or `https:` URL of an HTML page (an invalid URI rejects with `Invalid URI`, a PDF with `ERR_UNAVAILABLE`). A document that takes more than 30 seconds to load rejects with `Timed out loading the document`.

### Screen capture (`screenCapture`)

Implements [`expo-screen-capture`](https://docs.expo.dev/versions/latest/sdk/screen-capture/) (tracked version: 58.0) with [`setContentProtection()`](https://www.electronjs.org/docs/latest/api/base-window#winsetcontentprotectionenable-macos-windows), exported by the `react-native-electron/screen-capture` module. Content protection is supported on macOS and Windows only.

- `preventScreenCaptureAsync(key?: string): Promise<void>` and `allowScreenCaptureAsync(key?: string): Promise<void>`, with `'default'` as default key: the window is hidden from screenshots and screen recordings until every key is allowed again, including keys held by other views of the same window.
- `usePreventScreenCapture(key?: string): void`: prevents screen capture while the component is mounted.
- `isAvailableAsync(): Promise<boolean>`: `true` on macOS and Windows if the window is attached with the `screenCapture` module.
- `getPermissionsAsync()`, `requestPermissionsAsync()` and `usePermissions()`: granted, no permission is needed.
- Screenshot listeners (`addScreenshotListener()`, `removeScreenshotListener()`, `useScreenshotListener()`) and app switcher protection (`enableAppSwitcherProtectionAsync()`, `disableAppSwitcherProtectionAsync()`) are unavailable.

Keys are released when their page reloads, navigates to another page or is closed.

### Secure store (`secureStore`)

Implements [`expo-secure-store`](https://docs.expo.dev/versions/latest/sdk/securestore/) (tracked version: 58.0) with [Electron's `safeStorage`](https://www.electronjs.org/docs/latest/api/safe-storage), exported by the `react-native-electron/secure-store` module.

- `getItemAsync(key: string, options?: SecureStoreOptions): Promise<string | null>`
- `setItemAsync(key: string, value: string, options?: SecureStoreOptions): Promise<void>`
- `deleteItemAsync(key: string, options?: SecureStoreOptions): Promise<void>`
- `isAvailableAsync(): Promise<boolean>`: `false` if the window is not attached with the `secureStore` module, if encryption is not available, or on Linux if `safeStorage` falls back to a hardcoded password (`basic_text` backend).
- `canUseBiometricAuthentication(): boolean`: returns `false`.
- The keychain accessibility constants (`WHEN_UNLOCKED`...) are exported with the same values, and ignored.

Values are encrypted in the main process and the encrypted values are stored in the renderer's `localStorage`, scoped by the `keychainService` option. Encryption uses `safeStorage`'s asynchronous APIs: when `getItemAsync()` reads a value encrypted with a key that has since been rotated, the value is encrypted again and replaced. Keys must only contain alphanumeric characters, `.`, `-` and `_`. Setting `requireAuthentication: true` rejects with an `ERR_UNAVAILABLE` error, the other options are ignored. The synchronous `getItem()` and `setItem()` functions are unavailable.

On macOS, the encryption key is stored in the Keychain and tied to the app's code signature: values stored by an unsigned or ad-hoc signed build may not be readable after the app is signed differently, and macOS may prompt the user to allow access to the Keychain item.

### SQLite (`sqlite`)

Implements [`expo-sqlite`](https://docs.expo.dev/versions/latest/sdk/sqlite/) (tracked version: 58.0) with [Node's `node:sqlite`](https://nodejs.org/api/sqlite.html), exported by the `react-native-electron/sqlite` module. Databases are opened by a worker thread of the main process, so queries do not block the main process.

```js
attach(window.webContents, {
  origins: ['file://'],
  modules: { sqlite: { databases: ['app.db'] } },
})
```

- A window can only open the databases named in `databases`, and `':memory:'` databases private to the connection. Names are file names (no path separators), the files are in `<userData>/SQLite/` (`defaultDatabaseDirectory`), created on first open. The `directory` arguments are unavailable.
- `openDatabaseAsync(databaseName, options?)`: as in Expo, opens of the same database with the same options share a connection, closed when each has called `closeAsync()`, unless `useNewConnection: true` is set (`:memory:` databases are never shared). `deleteDatabaseAsync(databaseName)` rejects while a connection has the database open.
- `SQLiteDatabase`: `execAsync()`, `runAsync()`, `getFirstAsync()`, `getAllAsync()`, `getEachAsync()` (reads all the rows, then yields them), `prepareAsync()`, `withTransactionAsync()`, `withExclusiveTransactionAsync()` (on a new connection), `isInTransactionAsync()`, `closeAsync()` and the `sql` tagged template (awaited, `values()`, `first()` and `each()`). Parameters are bound as in Expo: variadic, array or object with the `$`, `:` or `@` prefix in keys, and unknown named parameters are ignored. Unlike Expo, object keys without a prefix also bind.
- `SQLiteStatement`: `executeAsync()`, `executeForRawResultAsync()`, `getColumnNamesAsync()` and `finalizeAsync()`. Execution reads all the rows of the result.
- `SQLiteProvider` and `useSQLiteContext()`, with `useSuspense`, `onInit` and `onError`.
- `addDatabaseChangeListener(listener)`: called for writes to databases the window opened with `enableChangeListener: true`, made through this module by any window or by the [kv-store](#key-value-store-sqlite-kv-store). Writes made by other processes or connections are not reported. Each statement sends one event per table it writes, `rowId` is the inserted row id for a single-row insert, otherwise `-1`.
- All the synchronous functions and methods, sessions, `serializeAsync()`, `deserializeDatabaseAsync()`, `backupDatabaseAsync()`, `loadExtensionAsync()`, `importDatabaseFromAssetAsync()` (and `SQLiteProvider`'s `assetSource`) and `configureWeb()` are unavailable. `bundledExtensions` is empty.

Databases use WAL journal mode. Connections do not wait for locks: a write to a database while another connection holds its write lock (an open transaction in another window, or `withTransactionAsync()` from the same page while using `withExclusiveTransactionAsync()`) rejects at once with SQLite's `database is locked` error, retrying is up to the app. `ATTACH` statements are denied and extensions cannot be loaded.

Connections, statements and open transactions of a page are closed (and rolled back) when it reloads, navigates to another page, crashes or is closed. Databases and statements that are garbage collected without `closeAsync()` or `finalizeAsync()` are also closed, as in Expo. Integers beyond `Number.MAX_SAFE_INTEGER` are read as approximate numbers, as in Expo.

### Key-value store (`sqlite-kv-store`)

Implements the [`expo-sqlite/kv-store`](https://docs.expo.dev/versions/latest/sdk/sqlite/#key-value-storage) key-value store (tracked version: 58.0), exported by the `react-native-electron/sqlite-kv-store` module and enabled by the `sqlite` module: grant the store's database, `ExpoSQLiteStorage` for the default `Storage`, in `databases`. Alias `expo-sqlite/kv-store` before `expo-sqlite`. Like Expo's, the store implements the `getItem()`, `setItem()`, `removeItem()`, `mergeItem()`, `getAllKeys()`, `clear()`, `multiGet()`, `multiSet()`, `multiRemove()` and `multiMerge()` methods of `@react-native-async-storage/async-storage`'s `AsyncStorage`, but not its other exports such as `useAsyncStorage()`, so it is not a drop-in for that package.

- `Storage`, `AsyncStorage` and the default export are the same `SQLiteStorage` instance, `new SQLiteStorage(databaseName)` uses another database. The data format is Expo's, so a database can be read by Expo apps.
- Asynchronous methods (`getItemAsync()`, `setItemAsync()`, `multiSet()`, `mergeItem()`...) use a connection of the page, `multiSet()`, `multiRemove()` and `multiMerge()` writing in one transaction.
- Synchronous methods (`getItemSync()`, `setItemSync()`...) are run by the main process, on a connection shared by every window: `closeSync()` does nothing. Reading a store that does not exist yet returns empty values without creating its database or table. An updater function passed to `setItemSync()` reads and writes in two calls, so a write from another window may happen between them.
- The main process can use the same stores, `Storage` and `SQLiteStorage` are also exported by `react-native-electron/main`. Their writes are sent to `addDatabaseChangeListener()` listeners.

Stores are shared by all the windows granted their database: windows writing at the same time can get `database is locked` errors, see [SQLite](#sqlite-sqlite).

### Clipboard (`clipboard`)

Implements [`expo-clipboard`](https://docs.expo.dev/versions/latest/sdk/clipboard/) (tracked version: 58.0) and the [`@react-native-clipboard/clipboard`](https://github.com/react-native-clipboard/clipboard) default export with [Electron's `clipboard` module](https://www.electronjs.org/docs/latest/api/clipboard), exported by the `react-native-electron/clipboard` module.

- `getStringAsync(options?: GetStringOptions): Promise<string>`, `setStringAsync(text: string, options?: SetStringOptions): Promise<boolean>` and `hasStringAsync(): Promise<boolean>`. The `'html'` string format is supported: `setStringAsync()` then also writes the text without tags as plain text, and `getStringAsync()` returns the plain text if the clipboard has no HTML.
- `getImageAsync(options: GetImageOptions): Promise<ClipboardImage | null>`: `data` is a PNG or JPEG data URL, `null` if the clipboard has no image. `jpegQuality` is between 0 and 1, defaulting to 1.
- `setImageAsync(base64Image: string): Promise<void>`: accepts base64 PNG or JPEG data, with or without a data URL prefix.
- `hasImageAsync(): Promise<boolean>`
- `getString(): Promise<string>`, `setString(value: string): Promise<void>` and `hasString(): Promise<boolean>`, also available on the default export (`Clipboard`).
- The URL functions (`getUrlAsync()`, `setUrlAsync()`, `hasUrlAsync()`) and clipboard listeners (`addClipboardListener()`, `removeClipboardListener()`) are unavailable, as well as the `ClipboardPasteButton` component, which is not exported.
- `ContentType` and `StringFormat` are exported with Expo's values, `isPasteButtonAvailable` is `false` and `ClipboardPasteButton` renders nothing, as on web.

## License

MIT  
See [LICENSE](LICENSE) file.
