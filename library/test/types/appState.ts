import type { AppState as RNAppState } from 'react-native'

import { AppState } from '../../src/apis/AppState.js'

export const appState: Pick<
  typeof RNAppState,
  'currentState' | 'isAvailable' | 'addEventListener'
> = AppState
