import type * as Expo from 'expo-application'

import * as Application from '../../src/application.js'
import type { NoMissingExports, SameEnum } from './parity.js'

export const application: Omit<typeof Expo, 'ApplicationReleaseType' | 'default'> = Application

export const names: NoMissingExports<typeof Expo, typeof Application> = true
export const enumApplicationReleaseType: SameEnum<
  typeof Expo.ApplicationReleaseType,
  typeof Application.ApplicationReleaseType
> = true
