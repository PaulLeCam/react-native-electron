# Design: react-native-web-lite entry points

## Motivation

Users who already use Tamagui have their own style engine and don't need react-native-web's full CSS-based style system. `@tamagui/react-native-web-lite` provides a tree-shakeable, ESM-native fork of react-native-web that uses inline styles instead — significantly reducing bundle size for these users.

This design adds two new entry points to react-native-electron that import from react-native-web-lite instead of react-native-web, and a new example app demonstrating the lite setup with Vite.

## Part 1: Library entry points

### New exports

```
exports:
  "."                        → lib/index.js                  (existing, uses react-native-web)
  "./lite"                   → lib/lite.js                   (new, uses @tamagui/react-native-web-lite)
  "./lite-without-animated"  → lib/lite-without-animated.js  (new, uses rnw-lite/without-animated)
  "./clipboard"              → lib/clipboard.js              (existing, unchanged)
  "./main"                   → lib/main.js                   (existing, unchanged)
  "./preload"                → lib/preload.js                (existing, unchanged)
```

### Source files

**`src/lite.ts`** — mirrors `src/index.ts` but:

- Imports from `@tamagui/react-native-web-lite` instead of `react-native-web`
- Exports the subset available in rnw-lite (everything in index.ts minus `Button` and `LayoutAnimation`)
- `Switch` and `TouchableHighlight` are re-exported as-is (they are `UnimplementedView` stubs in rnw-lite)
- Same electron API re-exports (`Alert`, `Linking`, `Platform`, `unstable_batchedUpdates`)

**`src/lite-without-animated.ts`** — mirrors `src/lite.ts` but:

- Imports from `@tamagui/react-native-web-lite/without-animated`
- `Animated` and `Easing` are stub implementations (no-op animations)
- `FlatList`, `SectionList`, `VirtualizedList`, `TouchableNativeFeedback` become stubs too (that's how rnw-lite/without-animated works)

### Export comparison

| Symbol | `index.ts` | `lite.ts` | `lite-without-animated.ts` |
|--------|:---:|:---:|:---:|
| Most components (View, Text, Image, etc.) | real | real | real |
| Animated, Easing | real | real | stub (no-op) |
| Button | real | omitted | omitted |
| LayoutAnimation | real | omitted | omitted |
| Switch, TouchableHighlight | real | stub | stub |
| FlatList, SectionList, VirtualizedList | real | real | stub |
| Alert, Linking, Platform (electron APIs) | real | real | real |
| Clipboard (separate entry) | real | real | real |

### Dependency strategy

No new peer dependencies are added. The existing `react-native-web` peer dependency remains for the main entry point.

Consumers who use the lite entry points are expected to install `@tamagui/react-native-web-lite` themselves. The lite source files import from that package name directly.

`peerDependenciesMeta` can optionally mark `react-native-web` as optional so consumers using only the lite entry points don't get peer dependency warnings.

### Package.json changes

- Add `./lite` and `./lite-without-animated` to the `exports` field (with types entries)
- No changes to `peerDependencies`

### TypeScript

Each source file has explicit import/export statements, so the existing `build:types` script (`tsc --emitDeclarationOnly`) will generate correct `.d.ts` files automatically.

## Part 2: Example app (Vite + Electron Forge)

### Purpose

A new `example-lite/` workspace that demonstrates using `react-native-electron/lite` with Vite as the bundler, still using Electron Forge as the dev/build tooling.

### Structure

```
example-lite/
  package.json              # Electron Forge + @electron-forge/plugin-vite
  forge.config.js           # Forge config referencing Vite configs
  vite.main.config.mjs      # Main process Vite config
  vite.renderer.config.mjs  # Renderer config with react-native aliasing
  vite.preload.config.mjs   # Preload script config
  src/
    main.js                 # Electron main process (uses Vite globals)
    renderer.js             # App bootstrap (same logic as existing example)
    App.js                  # Same app UI as existing example
    index.html              # HTML entry point
```

### Key differences from existing example

| Aspect | `example/` (existing) | `example-lite/` (new) |
|--------|----------------------|----------------------|
| Bundler plugin | `@electron-forge/plugin-webpack` | `@electron-forge/plugin-vite` |
| RN Web implementation | `react-native-web` (via library) | `@tamagui/react-native-web-lite` |
| Library entry point | `react-native-electron` (`.`) | `react-native-electron/lite` |
| package.json `main` | `.webpack/main` | `.vite/build/main.js` |
| Dev server globals | `MAIN_WINDOW_WEBPACK_ENTRY` | `MAIN_WINDOW_VITE_DEV_SERVER_URL` / `MAIN_WINDOW_VITE_NAME` |

### Forge config (`forge.config.js`)

Uses `@electron-forge/plugin-vite` with three build targets:
- `src/main.js` → main process
- Preload from `react-native-electron/lib/preload.js`
- One renderer named `main_window`

### Vite renderer config

Aliases:
- `react-native` → `../../library` (workspace link, resolves to the lite entry)
- `react-native-web` → `@tamagui/react-native-web-lite` (for any transitive imports)

Uses `@vitejs/plugin-react-swc` for JSX transform (consistent with the existing example's use of SWC).

### main.js changes

The Vite plugin uses different globals than the Webpack plugin:
- `MAIN_WINDOW_VITE_DEV_SERVER_URL` (string, set during dev)
- `MAIN_WINDOW_VITE_NAME` (string, used for production file path)

```js
if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
  appWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL)
} else {
  appWindow.loadFile(path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`))
}
```

### Dependencies

```json
{
  "dependencies": {
    "react": "^19.2.4",
    "react-dom": "^19.2.4",
    "react-native-electron": "workspace:*",
    "@tamagui/react-native-web-lite": "^2.0.0-rc.19"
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

### Workspace changes

Add `example-lite` to `pnpm-workspace.yaml`:

```yaml
packages:
  - example
  - example-lite
  - library
```

## Decisions

- **Approach**: Separate source files per entry point (explicit, no build magic)
- **Missing APIs**: Re-export whatever rnw-lite provides, even stubs; omit `Button` and `LayoutAnimation` which are completely absent
- **Dependencies**: Consumer handles installing `@tamagui/react-native-web-lite` — no new peer dep in library
- **Animated variant**: Offered as `./lite-without-animated` (flat, no nesting)
- **Example bundler**: Vite via `@electron-forge/plugin-vite`, with `@vitejs/plugin-react-swc` for JSX
- **Example app code**: Same logic as existing example, different imports and bundler config
