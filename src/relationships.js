export const settingName = /^[A-Za-z_][A-Za-z0-9_]*$/;
export function validKeyList(keys, minimum = 1) {
  return Array.isArray(keys) && keys.length >= minimum
    && keys.every(key => typeof key === 'string' && settingName.test(key))
    && new Set(keys).size === keys.length;
}
