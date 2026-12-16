import type { Appearance as RNAppearance } from 'react-native'

import { Appearance } from '../../src/apis/Appearance.js'

export const appearance: Pick<
  typeof RNAppearance,
  'getColorScheme' | 'setColorScheme' | 'addChangeListener'
> = Appearance
