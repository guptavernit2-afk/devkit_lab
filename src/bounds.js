export function validBounds(rule, nonnegative = false) {
  return rule !== null && typeof rule === 'object' && !Array.isArray(rule)
    && Object.keys(rule).length > 0 && Object.keys(rule).every(key => ['min', 'max'].includes(key))
    && Object.values(rule).every(value => Number.isSafeInteger(value) && (!nonnegative || value >= 0))
    && (rule.min === undefined || rule.max === undefined || rule.min <= rule.max);
}

export function withinBounds(value, rule) {
  return (rule.min === undefined || value >= rule.min) && (rule.max === undefined || value <= rule.max);
}
