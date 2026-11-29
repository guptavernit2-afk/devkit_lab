export const settingName = /^[A-Za-z_][A-Za-z0-9_]*$/;
export function validKeyList(keys, minimum = 1) {
  return Array.isArray(keys) && keys.length >= minimum
    && keys.every(key => typeof key === 'string' && settingName.test(key))
    && new Set(keys).size === keys.length;
}

export function validDependencyTargets(key, keys) {
  return settingName.test(key) && validKeyList(keys) && !keys.includes(key);
}

export function validExtraPrefixes(prefixes) {
  return validKeyList(prefixes, 0) && prefixes.every(prefix => /^[A-Za-z][A-Za-z0-9_]*_$/.test(prefix));
}

export function validKeyGroups(groups) {
  return Array.isArray(groups) && groups.every(group => validKeyList(group, 2))
    && new Set(groups.map(group => [...group].sort().join(','))).size === groups.length;
}
