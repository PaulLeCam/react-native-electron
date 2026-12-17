## v0.23.0 (2026-12-17)

### Breaking changes

- Updated React Native for Web dependency to v0.22, React v19 and Electron v45 are now required.
- Removed `InteractionManager` and `Touchable` exports, removed from React Native for Web.
- Importing `react-native-electron/main` no longer registers handlers. Each window must be attached with `attach(webContents, { origins, modules })`, enabling the `alert`, `clipboard` and `linking` modules as needed. Calls are only accepted from the top-level frame of the attached window while it shows a page from the allowed origins.
- `Linking.addEventListener()` now returns a subscription with a `remove()` method, `Linking.removeEventListener()` is removed, matching React Native.
- Library is now built with tsdown, output moved from `lib` to `dist` (package exports are unchanged).

### New features

- Added `InputAccessoryView`, `PlatformColor`, `useAnimatedColor`, `useAnimatedValue`, `useAnimatedValueXY` and `useAppState` exports, and the `AppStateStatus` type.
- Added `handleDeepLinks(app)` to `react-native-electron/main`, forwarding macOS `open-url` and `second-instance` URLs to `Linking`. URLs received before the page has called `Linking.getInitialURL()` are returned by it, so `Linking.getInitialURL()` returns the URL that launched the app on macOS.
- Added `getURLFromArgv()` to `react-native-electron/main`, returning the last URL in command line arguments, such as those of `second-instance` events.
- Added the `appearance` module: `Appearance.setColorScheme()` also sets Electron's `nativeTheme.themeSource`, so native UI follows the color scheme (app-wide).
- Added the `appState` module: `AppState` and `useAppState()` report `inactive` when the window is visible but not focused, and `background` when it is minimized or hidden.
- `AppState` supports the `blur` and `focus` events.
- Added the `react-native-electron/application` module, implementing `expo-application`'s `applicationName` and `nativeApplicationVersion`.
- Added the `react-native-electron/localization` module, implementing `expo-localization`'s `getLocales()`, `getCalendars()`, `useLocales()` and `useCalendars()` from the system languages.
- Added the `react-native-electron/device` module, implementing `expo-device` with Node's `os` module.
- Added the `react-native-electron/notifications` module, implementing a subset of `expo-notifications`: local notifications now, after a time interval or at a date, with Expo's foreground handler rule and responses.
- Added the `react-native-electron/print` module, implementing `expo-print`: prints the current window or HTML rendered with JavaScript disabled, and writes PDFs.
- Added the `react-native-electron/screen-capture` module, implementing `expo-screen-capture` with the windows' content protection on macOS and Windows.
- Added the `react-native-electron/keep-awake` module, implementing `expo-keep-awake` with Electron's `powerSaveBlocker`.
- Added the `react-native-electron/sqlite` module, implementing `expo-sqlite` with `node:sqlite` in a worker thread of the main process, for the databases granted to each window in `attach()`.
- Added the `react-native-electron/sqlite-kv-store` module, implementing `expo-sqlite/kv-store`'s `Storage` with synchronous methods run by the main process, which can also use the stores from `react-native-electron/main`.
- Added the `react-native-electron/secure-store` module, implementing `expo-secure-store` with Electron's `safeStorage`.
- Added `expo-clipboard` functions to the `react-native-electron/clipboard` module, including images and HTML, and the `@react-native-clipboard/clipboard` default export.
- `Alert.alert()` supports the `'cancel'` button style, pressed when the dialog is dismissed with Escape.
- Exported the remaining constants of the tracked Expo packages (enums, `isPasteButtonAvailable`, `ClipboardPasteButton`), so each module is a complete drop-in.
- Calling a module that is not enabled for the window fails with an error whose `code` is `'ERR_UNAVAILABLE'`.
- Example app now uses TypeScript, Electron Forge and Vite, and demonstrates each module, importing the Expo modules by their package names.

### Bug fixes

- Fixed `Linking.getInitialURL()` returning a Chromium switch instead of the URL in packaged apps, it now returns the last URL in the command line arguments.

## v0.22.0 (2025-07-30)

- Updated React Native for Web dependency to v0.21.
- Updated Electron dependency to v35.0.
- Removed the following exports from React Native for Web not supported by React Native: `Checkbox`, `Clipboard`, `Picker`, `ProgressBar`, `render`, `unmountComponentAtNode`, `unstable_createElement`, `useLocaleContext`, `YellowBox`.
- Added `react-native-electron/clipboard` export.

## v0.21.0 (2025-04-04)

Updated React Native for Web dependency to v0.20, adding support for React v19.

## v0.20.2 (2025-02-05)

Fixed `alert()` button handling ([PR #29](https://github.com/PaulLeCam/react-native-electron/pull/29) by [hans00](https://github.com/hans00)).

## v0.20.0 (2024-10-25)

- Updated Electron dependency to v33.0.
- Refactored setup.

## v0.19.0 (2023-04-09)

- Updated React Native for Web dependency to v0.19.
- Updated Electron dependency to v24.0.

## v0.18.0 (2022-08-06)

- Updated React dependency to v18.
- Updated React Native for Web dependency to v0.18.
- Updated Electron dependency to v20.0.

## v0.17.0 (2022-02-26)

- Updated Electron dependency to v17.0.
- Added `Platform` API
  ([PR #26](https://github.com/PaulLeCam/react-native-electron/pull/26) by
  [hans00](https://github.com/hans00)).

## v0.16.0 (2021-11-14)

- Updated React Native for Web dependency to v0.17.
- Updated Electron dependency to v15.0.
- Updated internal logic to work with Electron's context isolation.

## v0.15.0 (2021-02-17)

- Updated React Native for Web dependency to v0.15, that now has a peer
  dependency on React v17.0.
- Updated Electron dependency to v11.0.
- Removed custom `Appearance` and `Clipboard` APIs and `useColorScheme` hook,
  instead exporting the React Native Web implementation.
- Updated logic to no longer require `webPreferences.nodeIntegration` to be set
  to `true` in Electron's `BrowserWindow` options.

## v0.14.0 (2020-07-11)

- Updated React Native for Web dependency to v0.13.
- Updated Electron dependency to v9.0.

## v0.13.0 (2020-04-04)

- Updated Electron dependency to v8.0.
- Added `Appearance` API and `useColorScheme` hook introduced in React Native
  v0.62.

## v0.12.0 (2020-01-30)

- Updated React Native for Web dependency to v0.12.
- Updated Electron dependency to v7.0.
- Removed `WebView` component as it's been removed from React Native.

## v0.11.0 (2019-03-17)

- Updated React Native for Web dependency to v0.11.
- Removed `ART` export as it's been removed from React Native for Web.

## v0.10.0 (2019-01-31)

- Updated Electron dependency to v4.0.
- Updated React Native for Web dependency to v0.10.

## v0.9.0 (2018-09-20)

Updated Electron dependency to v3.0.

## v0.8.0 (2018-09-17)

- Updated React Native for Web dependency to v0.9.
- Updated Babel to v7.

## v0.7.0 (2018-06-05)

Updated React Native for Web dependency to v0.8.

## v0.6.0 (2018-05-23)

- Updated Electron dependency to v2.0.
- Updated React Native for Web dependency to v0.7.

## v0.5.1 (2018-04-20)

Fixed missing export of `StatusBar` component.

## v0.5.0 (2018-04-20)

Updated React Native for Web dependency to v0.6.

## v0.4.2 (2018-03-23)

- Updated Electron dependency to v1.8.4 to include the
  [webview vulnerability fix](https://electronjs.org/blog/webview-fix).
- Updated example to webpack 4 and webpack-serve.

## v0.4.1 (2018-02-22)

Fixed `canOpenURL()` and `getInitialURL()` returning promises in Linking module.

## v0.4.0 (2018-02-20)

- Updated Electron dependency to v1.8.
- Updated React Native for Web dependency to v0.5.

## v0.3.0 (2018-01-09)

Updated dependency to React Native for Web v0.3.

## v0.2.0 (2017-12-21)

Updated dependency to React Native for Web v0.2.

## v0.1.1 (2017-11-17)

Updated dependency to React Native for Web v0.1.14.

## v0.1.0 (2017-09-28)

First minor release following React v16 and React Native for Web v0.1 releases.
