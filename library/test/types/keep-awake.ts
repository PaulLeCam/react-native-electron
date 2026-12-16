import type * as Expo from 'expo-keep-awake'

import * as KeepAwake from '../../src/keep-awake.js'
import type { NoMissingExports, SameEnum } from './parity.js'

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

export const names: NoMissingExports<typeof Expo, typeof KeepAwake> = true
export const enumKeepAwakeEventState: SameEnum<
  typeof Expo.KeepAwakeEventState,
  typeof KeepAwake.KeepAwakeEventState
> = true
