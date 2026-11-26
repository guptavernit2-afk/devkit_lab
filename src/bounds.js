export function validBounds(rule, nonnegative = false) {
  return rule !== null && typeof rule === 'object' && !Array.isArray(rule)
    && Object.keys(rule).length > 0 && Object.keys(rule).every(key => ['min', 'max'].includes(key))
    && Object.values(rule).every(value => Number.isSafeInteger(value) && (!nonnegative || value >= 0))
    && (rule.min === undefined || rule.max === undefined || rule.min <= rule.max);
}

export function integerLengthFits(min, max, rule) {
  if (min > max) return false;
  const overlaps = (shortest, longest) => shortest <= (rule.max ?? Infinity)
    && longest >= (rule.min ?? 0);

  // Decimal length is monotonic in magnitude on each side of zero.
  return (min < 0 && overlaps(String(Math.min(max, -1)).length, String(min).length))
    || (max >= 0 && overlaps(String(Math.max(min, 0)).length, String(max).length));
}

export function withinBounds(value, rule) {
  return (rule.min === undefined || value >= rule.min) && (rule.max === undefined || value <= rule.max);
}
