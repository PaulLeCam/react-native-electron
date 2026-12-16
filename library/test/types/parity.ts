type Missing<Package, Module> = Exclude<keyof Package, keyof Module | 'default'>

/** `true` when every export name of the package exists in the module, otherwise the missing names */
export type NoMissingExports<Package, Module> = [Missing<Package, Module>] extends [never]
  ? true
  : Missing<Package, Module>

type Shape<Enum> = [keyof Enum, `${Enum[keyof Enum] & (string | number)}`]

/** `true` when both enums have the same member names and values */
export type SameEnum<Expo, Ours> = [Shape<Expo>] extends [Shape<Ours>]
  ? [Shape<Ours>] extends [Shape<Expo>]
    ? true
    : false
  : false
