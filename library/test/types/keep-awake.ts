import type * as Expo from 'expo-keep-awake'

import * as KeepAwake from '../../src/keep-awake.js'

export const keepAwake: Pick<
  typeof Expo,
  | 'activateKeepAwake'
  | 'activateKeepAwakeAsync'
  | 'deactivateKeepAwake'
  | 'useKeepAwake'
  | 'isAvailableAsync'
  | 'ExpoKeepAwakeTag'
  | 'addListener'
> = KeepAwake
