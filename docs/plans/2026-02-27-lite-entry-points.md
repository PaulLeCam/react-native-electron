# Lite Entry Points Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add `react-native-electron/lite` and `react-native-electron/lite-without-animated` entry points backed by `@tamagui/react-native-web-lite`, plus a new Vite-based example app demonstrating usage.

**Architecture:** Two new source files in the library (`lite.ts`, `lite-without-animated.ts`) that mirror `index.ts` but import from `@tamagui/react-native-web-lite` instead of `react-native-web`. A new `example-lite/` workspace uses Electron Forge with the Vite plugin to bundle the lite entry point.

**Tech Stack:** TypeScript, SWC, Vite, Electron Forge, `@tamagui/react-native-web-lite`, `@vitejs/plugin-react-swc`

**Design doc:** `docs/plans/2026-02-27-lite-entry-points-design.md`

---

### Task 1: Create `src/lite.ts`

**Files:**
- Create: `library/src/lite.ts`

**Step 1: Create the lite entry point**

Create `library/src/lite.ts` with the same structure as `library/src/index.ts`, but importing from `@tamagui/react-native-web-lite` and omitting `Button` and `LayoutAnimation` (which don't exist in rnw-lite):

```ts
// Export public APIs from react-native-web-lite supported by react-native
export {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Appearance,
  AppRegistry,
  AppState,
  BackHandler,
  DeviceEventEmitter,
  Dimensions,
  Easing,
  FlatList,
  findNodeHandle,
  I18nManager,
  Image,
  ImageBackground,
  InteractionManager,
  Keyboard,
  KeyboardAvoidingView,
  LogBox,
  Modal,
  NativeEventEmitter,
  NativeModules,
  PanResponder,
  PixelRatio,
  Pressable,
  processColor,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  SectionList,
  Share,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  Touchable,
  TouchableHighlight,
  TouchableNativeFeedback,
  TouchableOpacity,
  TouchableWithoutFeedback,
  UIManager,
  useColorScheme,
  useWindowDimensions,
  Vibration,
  View,
  VirtualizedList,
} from '@tamagui/react-native-web-lite'

// react-native-electron APIs
export * as Alert from './apis/Alert.js'
export * as Linking from './apis/Linking.js'
export * as Platform from './apis/Platform.js'

// react-native APIs needed by some modules
export const unstable_batchedUpdates = (callback: () => void) => {
  callback()
}

if (window.ReactNativeElectron == null) {
  console.warn(
    'Could not access React Native Electron APIs, make sure the "react-native-electron/preload.js" script is preloaded in this window.',
  )
}
```

Note: `Button` and `LayoutAnimation` are intentionally omitted — they don't exist in `@tamagui/react-native-web-lite`. `Switch` and `TouchableHighlight` are included — they exist as `UnimplementedView` stubs in rnw-lite.

**Step 2: Commit**

```bash
git add library/src/lite.ts
git commit -m "Add lite entry point source importing from react-native-web-lite"
```

---

### Task 2: Create `src/lite-without-animated.ts`

**Files:**
- Create: `library/src/lite-without-animated.ts`

**Step 1: Create the lite-without-animated entry point**

Create `library/src/lite-without-animated.ts` — same as `lite.ts` but importing from `@tamagui/react-native-web-lite/without-animated`:

```ts
// Export public APIs from react-native-web-lite (without animated) supported by react-native
export {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Appearance,
  AppRegistry,
  AppState,
  BackHandler,
  DeviceEventEmitter,
  Dimensions,
  Easing,
  FlatList,
  findNodeHandle,
  I18nManager,
  Image,
  ImageBackground,
  InteractionManager,
  Keyboard,
  KeyboardAvoidingView,
  LogBox,
  Modal,
  NativeEventEmitter,
  NativeModules,
  PanResponder,
  PixelRatio,
  Pressable,
  processColor,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  SectionList,
  Share,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  Touchable,
  TouchableHighlight,
  TouchableNativeFeedback,
  TouchableOpacity,
  TouchableWithoutFeedback,
  UIManager,
  useColorScheme,
  useWindowDimensions,
  Vibration,
  View,
  VirtualizedList,
} from '@tamagui/react-native-web-lite/without-animated'

// react-native-electron APIs
export * as Alert from './apis/Alert.js'
export * as Linking from './apis/Linking.js'
export * as Platform from './apis/Platform.js'

// react-native APIs needed by some modules
export const unstable_batchedUpdates = (callback: () => void) => {
  callback()
}

if (window.ReactNativeElectron == null) {
  console.warn(
    'Could not access React Native Electron APIs, make sure the "react-native-electron/preload.js" script is preloaded in this window.',
  )
}
```

Note: In the `without-animated` variant, `Animated`/`Easing` are no-op stubs, and `FlatList`/`SectionList`/`VirtualizedList`/`TouchableNativeFeedback` are also stubs. We still export them so consumers get consistent named exports.

**Step 2: Commit**

```bash
git add library/src/lite-without-animated.ts
git commit -m "Add lite-without-animated entry point source"
```

---

### Task 3: Update library `package.json` exports

**Files:**
- Modify: `library/package.json`

**Step 1: Add new exports to the exports field**

In `library/package.json`, add the `./lite` and `./lite-without-animated` entries to the `exports` object. The final `exports` should be:

```json
  "exports": {
    ".": "./lib/index.js",
    "./clipboard": {
      "types": "./lib/clipboard.d.ts",
      "default": "./lib/clipboard.js"
    },
    "./lite": {
      "types": "./lib/lite.d.ts",
      "default": "./lib/lite.js"
    },
    "./lite-without-animated": {
      "types": "./lib/lite-without-animated.d.ts",
      "default": "./lib/lite-without-animated.js"
    },
    "./main": "./lib/main.js",
    "./preload": "./lib/preload.js"
  },
```

**Step 2: Mark react-native-web as optional in peerDependenciesMeta**

Add a `peerDependenciesMeta` field after `peerDependencies`:

```json
  "peerDependenciesMeta": {
    "react-native-web": {
      "optional": true
    }
  },
```

This prevents peer dependency warnings for consumers who only use the lite entry points.

**Step 3: Add `@tamagui/react-native-web-lite` to devDependencies**

Add to `devDependencies` so the library can type-check the lite source files:

```json
    "@tamagui/react-native-web-lite": "^2.0.0-rc.19"
```

**Step 4: Commit**

```bash
git add library/package.json
git commit -m "Add lite and lite-without-animated exports to package.json"
```

---

### Task 4: Update TypeScript config for lite entry points

**Files:**
- Modify: `library/tsconfig.json`

**Step 1: Add path mapping for react-native-web-lite**

The existing `tsconfig.json` maps `react-native-web` to `react-native` types. Add a similar mapping for `@tamagui/react-native-web-lite` so the compiler resolves types correctly. Update `library/tsconfig.json`:

```json
{
  "compilerOptions": {
    "declaration": true,
    "strict": true,
    "baseUrl": ".",
    "paths": {
      "react-native-web": ["../node_modules/react-native/types"],
      "react-native-web/*": ["../node_modules/react-native/types/*"],
      "@tamagui/react-native-web-lite": ["../node_modules/react-native/types"],
      "@tamagui/react-native-web-lite/*": ["../node_modules/react-native/types/*"]
    }
  }
}
```

**Step 2: Verify types compile**

Run: `cd library && pnpm run test:types`
Expected: No type errors (exit 0)

**Step 3: Verify build succeeds**

Run: `cd library && pnpm run build`
Expected: `lib/lite.js`, `lib/lite.d.ts`, `lib/lite-without-animated.js`, `lib/lite-without-animated.d.ts` all generated

**Step 4: Commit**

```bash
git add library/tsconfig.json
git commit -m "Add TypeScript path mappings for react-native-web-lite"
```

---

### Task 5: Install dependencies and verify library build

**Step 1: Install dependencies**

Run from repo root: `pnpm install`

This picks up the new `@tamagui/react-native-web-lite` dev dependency.

**Step 2: Build the library**

Run: `pnpm run build`
Expected: Clean build with all files in `library/lib/` including `lite.js`, `lite.d.ts`, `lite-without-animated.js`, `lite-without-animated.d.ts`

**Step 3: Commit lockfile**

```bash
git add pnpm-lock.yaml
git commit -m "Update lockfile with @tamagui/react-native-web-lite"
```

---

### Task 6: Create `example-lite/` workspace scaffold

**Files:**
- Create: `example-lite/package.json`
- Create: `example-lite/forge.config.js`
- Create: `example-lite/src/index.html`
- Modify: `pnpm-workspace.yaml`

**Step 1: Add example-lite to workspace**

Update `pnpm-workspace.yaml`:

```yaml
packages:
  - example
  - example-lite
  - library

onlyBuiltDependencies:
  - '@biomejs/biome'
  - '@swc/core'
  - electron
```

**Step 2: Create `example-lite/package.json`**

```json
{
  "name": "example-lite",
  "productName": "React Native Electron Lite",
  "version": "1.0.0",
  "description": "Example React Native Electron application using Vite and react-native-web-lite",
  "author": {
    "name": "Paul Le Cam",
    "email": "paul@ulem.net"
  },
  "keywords": [],
  "license": "MIT",
  "main": ".vite/build/main.js",
  "scripts": {
    "start": "electron-forge start",
    "make": "electron-forge make",
    "package": "electron-forge package"
  },
  "dependencies": {
    "@tamagui/react-native-web-lite": "^2.0.0-rc.19",
    "react": "^19.2.4",
    "react-dom": "^19.2.4",
    "react-native-electron": "workspace:*"
  },
  "devDependencies": {
    "@electron-forge/cli": "^7.11.1",
    "@electron-forge/maker-zip": "^7.11.1",
    "@electron-forge/plugin-vite": "^7.11.1",
    "@vitejs/plugin-react-swc": "^4.0.0",
    "electron": "^40.6.1",
    "vite": "^6.0.0"
  }
}
```

**Step 3: Create `example-lite/forge.config.js`**

```js
module.exports = {
  makers: [
    {
      name: '@electron-forge/maker-zip',
    },
  ],
  plugins: [
    {
      name: '@electron-forge/plugin-vite',
      config: {
        build: [
          {
            entry: 'src/main.js',
            config: 'vite.main.config.mjs',
          },
          {
            entry: './node_modules/react-native-electron/lib/preload.js',
            config: 'vite.preload.config.mjs',
          },
        ],
        renderer: [
          {
            name: 'main_window',
            config: 'vite.renderer.config.mjs',
          },
        ],
      },
    },
  ],
}
```

**Step 4: Create `example-lite/src/index.html`**

```html
<!DOCTYPE html>
<html>
  <head>
    <title>React Native Electron Lite</title>
    <meta charset="utf-8" />
    <style>
      html, body { height: 100%; }
      body { overflow: hidden; }
      #app { display: flex; height: 100%; }
    </style>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/renderer.js"></script>
  </body>
</html>
```

**Step 5: Commit**

```bash
git add pnpm-workspace.yaml example-lite/package.json example-lite/forge.config.js example-lite/src/index.html
git commit -m "Add example-lite workspace scaffold with Electron Forge + Vite config"
```

---

### Task 7: Create Vite config files for example-lite

**Files:**
- Create: `example-lite/vite.main.config.mjs`
- Create: `example-lite/vite.renderer.config.mjs`
- Create: `example-lite/vite.preload.config.mjs`

**Step 1: Create `example-lite/vite.main.config.mjs`**

```js
import { defineConfig } from 'vite'

export default defineConfig({})
```

**Step 2: Create `example-lite/vite.renderer.config.mjs`**

```js
import path from 'node:path'
import react from '@vitejs/plugin-react-swc'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      'react-native': path.resolve(__dirname, '../library/lib/lite.js'),
    },
  },
})
```

Key: `react-native` is aliased to the library's built `lite.js` entry point, so `import { View } from 'react-native'` resolves to the lite re-exports.

**Step 3: Create `example-lite/vite.preload.config.mjs`**

```js
import { defineConfig } from 'vite'

export default defineConfig({})
```

**Step 4: Commit**

```bash
git add example-lite/vite.main.config.mjs example-lite/vite.renderer.config.mjs example-lite/vite.preload.config.mjs
git commit -m "Add Vite config files for example-lite"
```

---

### Task 8: Create example-lite app source files

**Files:**
- Create: `example-lite/src/main.js`
- Create: `example-lite/src/renderer.js`
- Create: `example-lite/src/App.js`

**Step 1: Create `example-lite/src/main.js`**

Adapted from `example/src/main.js` to use Vite globals instead of Webpack globals:

```js
const path = require('node:path')
const { app, BrowserWindow } = require('electron')

let appWindow = null

const createWindow = () => {
  appWindow = new BrowserWindow({
    width: 800,
    height: 600,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, `preload.js`),
    },
  })

  appWindow.once('ready-to-show', () => {
    appWindow.show()
  })

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    appWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL)
  } else {
    appWindow.loadFile(path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`))
  }
}

const gotTheLock = app.requestSingleInstanceLock()

if (!gotTheLock) {
  app.quit()
} else {
  const { sendOpenURL } = require('react-native-electron/main')

  app.on('second-instance', (_event, argv) => {
    if (appWindow != null) {
      if (appWindow.isMinimized()) {
        appWindow.restore()
      }
      if (typeof argv[1] === 'string') {
        sendOpenURL(argv[1])
      }
      appWindow.focus()
    }
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit()
    }
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })

  app.whenReady().then(() => {
    createWindow()
  })
}
```

**Step 2: Create `example-lite/src/renderer.js`**

Same as the existing example — the `react-native` import will resolve to the lite entry via Vite aliasing:

```js
import { AppRegistry } from 'react-native'

import App from './App'

AppRegistry.registerComponent('App', () => App)
AppRegistry.runApplication('App', {
  initialProps: {},
  rootTag: document.getElementById('app'),
})
```

**Step 3: Create `example-lite/src/App.js`**

Copy from `example/src/App.js` — identical content. The `react-native` imports will resolve to the lite entry through the Vite alias.

```js
import { StrictMode, useEffect, useState } from 'react'
import {
  Alert,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native'
import * as Clipboard from 'react-native-electron/clipboard'

const WEBSITES = {
  'React Native': 'https://reactnative.dev/docs/getting-started',
  'React Native for Web': 'https://necolas.github.io/react-native-web/',
  Electron: 'https://electronjs.org/docs/',
}

const GREY_LIGHT = '#EEEEEE'
const GREY_DARK = '#333333'

const styles = StyleSheet.create({
  layout: {
    flex: 1,
    flexDirection: 'column',
  },
  layoutDark: {
    backgroundColor: GREY_DARK,
  },
  titleView: {
    padding: 20,
    paddingBottom: 0,
  },
  titleText: {
    fontSize: 32,
    textAlign: 'center',
  },
  titleTextDark: {
    color: GREY_LIGHT,
  },
  subtitleView: {
    padding: 10,
    paddingBottom: 20,
  },
  subtitleText: {
    fontSize: 24,
    textAlign: 'center',
  },
  subtitleTextDark: {
    color: GREY_LIGHT,
  },
  navBar: {
    backgroundColor: GREY_LIGHT,
    flexDirection: 'row',
  },
  navBarTab: {
    backgroundColor: GREY_LIGHT,
    borderColor: GREY_LIGHT,
    borderWidth: 7,
    padding: 3,
  },
  navBarTabActive: {
    borderBottomColor: GREY_DARK,
  },
  uriBar: {
    backgroundColor: GREY_DARK,
    flexDirection: 'row',
  },
  uriValueView: {
    flex: 1,
    padding: 10,
  },
  uriText: {
    color: 'white',
  },
  uriTouchable: {
    padding: 10,
  },
  webView: {
    height: 400,
  },
})

function getWebsite(nameOrURI) {
  for (const [name, uri] of Object.entries(WEBSITES)) {
    if (name === nameOrURI || uri === nameOrURI) {
      return name
    }
  }
}

function NavBar({ active, onSelect }) {
  const tabs = Object.keys(WEBSITES).map((website) => (
    <Pressable
      key={website}
      onPress={() => {
        onSelect(website)
      }}>
      <View style={[styles.navBarTab, active === website && styles.navBarTabActive]}>
        <Text>{website}</Text>
      </View>
    </Pressable>
  ))

  return <View style={styles.navBar}>{tabs}</View>
}

function UriBar({ uri }) {
  return (
    <View style={styles.uriBar}>
      <View style={styles.uriValueView}>
        <Text numberOfLines={1} style={styles.uriText}>
          {uri}
        </Text>
      </View>
      <TouchableOpacity
        onPress={() => {
          Clipboard.setString(uri)
          Alert.alert('Copy to clipboard', `Copied URI to clipboard: ${uri}`)
        }}
        style={styles.uriTouchable}>
        <Text style={styles.uriText}>Copy to clipboard</Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => {
          Linking.openURL(uri)
        }}
        style={styles.uriTouchable}>
        <Text style={styles.uriText}>Open in browser</Text>
      </TouchableOpacity>
    </View>
  )
}

function SelectUriBar() {
  return (
    <View style={styles.uriBar}>
      <View style={styles.uriValueView}>
        <Text numberOfLines={1} style={styles.uriText}>
          Select one of the projects above to load its documentation
        </Text>
      </View>
    </View>
  )
}

function schemeStyle(styleName, colorScheme) {
  const baseStyle = styles[styleName]
  return colorScheme === 'dark' ? [baseStyle, styles[`${styleName}Dark`]] : baseStyle
}

export default function App() {
  const colorScheme = useColorScheme()
  const [website, setWebSite] = useState(null)

  useEffect(() => {
    const handler = (e) => {
      const match = getWebsite(e.url)
      if (match != null) {
        setWebSite(match)
      }
    }
    Linking.addEventListener('url', handler)

    Linking.getInitialURL().then((url) => {
      const match = getWebsite(url)
      if (match != null) {
        setWebSite(match)
      }
    })

    return () => {
      Linking.removeEventListener('url', handler)
    }
  }, [])

  let uri
  let uriBar
  if (website) {
    uri = WEBSITES[website]
    uriBar = <UriBar uri={uri} />
  } else {
    uriBar = <SelectUriBar />
  }

  return (
    <StrictMode>
      <View style={schemeStyle('layout', colorScheme)}>
        <View style={styles.titleView}>
          <Text style={schemeStyle('titleText', colorScheme)}>React Native Electron</Text>
        </View>
        <View style={styles.subtitleView}>
          <Text style={schemeStyle('subtitleText', colorScheme)}>
            Electron extensions to React Native for Web on {Platform.nativeOS}
          </Text>
        </View>
        <NavBar active={website} onSelect={setWebSite} />
        {uriBar}
      </View>
    </StrictMode>
  )
}
```

**Step 4: Commit**

```bash
git add example-lite/src/main.js example-lite/src/renderer.js example-lite/src/App.js
git commit -m "Add example-lite app source files"
```

---

### Task 9: Install all dependencies and smoke test

**Step 1: Install dependencies**

Run from repo root: `pnpm install`

This installs all workspace dependencies including `@tamagui/react-native-web-lite`, `@electron-forge/plugin-vite`, `@vitejs/plugin-react-swc`, and `vite`.

**Step 2: Build the library**

Run: `pnpm run build`
Expected: Clean build, `library/lib/` contains `lite.js`, `lite.d.ts`, `lite-without-animated.js`, `lite-without-animated.d.ts` alongside existing outputs.

**Step 3: Start the lite example**

Run: `cd example-lite && pnpm start`
Expected: Electron window opens showing the same app UI as the existing example. Verify:
- Title "React Native Electron" renders
- Tab navigation works (click tabs, border changes)
- "Open in browser" opens the URL in the default browser
- "Copy to clipboard" copies and shows the alert dialog

**Step 4: Commit lockfile**

```bash
git add pnpm-lock.yaml
git commit -m "Update lockfile with example-lite dependencies"
```

---

### Task 10: Add start:lite script to root package.json

**Files:**
- Modify: `package.json` (repo root)

**Step 1: Add start:lite script**

Add a `start:lite` script to the root `package.json` for convenience, mirroring the existing `start` script:

```json
  "scripts": {
    "lint": "biome check --write",
    "build": "cd library && pnpm run build",
    "start": "cd example && pnpm start",
    "start:lite": "cd example-lite && pnpm start"
  },
```

**Step 2: Commit**

```bash
git add package.json
git commit -m "Add start:lite script to root package.json"
```
