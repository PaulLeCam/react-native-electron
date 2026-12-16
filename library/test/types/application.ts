import type * as Expo from 'expo-application'

import * as Application from '../../src/application.js'

export const application: Omit<typeof Expo, 'ApplicationReleaseType' | 'default'> = Application
